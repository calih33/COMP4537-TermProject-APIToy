// class UserService: creating, updating and deleting accounts, with validation and the last-admin guard.
// This file was written with help from Claude Code.
import bcrypt from 'bcrypt';
import { messages } from '../lang/en/messages.js';
import { HttpError } from '../middleware/errorHandler.js';
import { UserModel } from '../models/UserModel.js';

const SALT_ROUNDS = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = new Set(['user', 'admin']);

const userModel = new UserModel();

// Lower-cased, trimmed email, or '' if it isn't a string.
export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidEmail(normalizedEmail) {
  return EMAIL_PATTERN.test(normalizedEmail);
}

export function isValidPassword(password) {
  return typeof password === 'string' && password !== '';
}

function requireEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) throw new HttpError(400, messages.users.invalidEmail);
  return normalizedEmail;
}

function requirePassword(password) {
  if (!isValidPassword(password)) throw new HttpError(400, messages.users.invalidPassword);
}

function requireRole(role) {
  if (!ROLES.has(role)) throw new HttpError(400, messages.users.invalidRole);
}

// MySQL rejects a second account with the same email (UNIQUE), which becomes a 409.
async function withDuplicateEmailCheck(work) {
  try {
    return await work();
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, messages.auth.emailTaken);
    throw err;
  }
}

export class UserService {
  async create({ email, password, role = 'user' }) {
    const normalizedEmail = requireEmail(email);
    requirePassword(password);
    requireRole(role);

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const id = await withDuplicateEmailCheck(() =>
      userModel.create(normalizedEmail, passwordHash, role),
    );
    return { id, email: normalizedEmail, role };
  }

  // changes: any of { email, password, role }. Fields left undefined stay as they are.
  async update(id, { email, password, role } = {}) {
    const user = await this.#findOrThrow(id);

    const fields = {};
    if (email !== undefined) fields.email = requireEmail(email);
    if (password !== undefined) requirePassword(password);
    if (role !== undefined) {
      requireRole(role);
      fields.role = role;
    }
    if (email === undefined && password === undefined && role === undefined) {
      throw new HttpError(400, messages.users.nothingToUpdate);
    }

    if (user.role === 'admin' && fields.role === 'user') await this.#ensureAnotherAdminExists();
    if (password !== undefined) fields.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    await withDuplicateEmailCheck(() => userModel.update(id, fields));
    return { id: user.id, email: fields.email ?? user.email, role: fields.role ?? user.role };
  }

  async delete(id) {
    const user = await this.#findOrThrow(id);
    if (user.role === 'admin') await this.#ensureAnotherAdminExists();
    await userModel.delete(id);
  }

  // Asks for the current password before a user changes or deletes their own account.
  async verifyPassword(id, password) {
    const passwordHash = await userModel.findPasswordHash(id);
    const matches =
      passwordHash !== null &&
      isValidPassword(password) &&
      (await bcrypt.compare(password, passwordHash));
    if (!matches) throw new HttpError(403, messages.users.wrongPassword);
  }

  async #findOrThrow(id) {
    const user = await userModel.findById(id);
    if (!user) throw new HttpError(404, messages.users.notFound);
    return user;
  }

  // Stops the site from being left with no administrator.
  async #ensureAnotherAdminExists() {
    if ((await userModel.countAdmins()) <= 1) {
      throw new HttpError(409, messages.users.lastAdmin);
    }
  }
}
