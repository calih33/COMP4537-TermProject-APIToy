// class AuthService: register, login, JWT signing, and the auth cookie settings.
// This file was written with help from Claude Code.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { messages } from '../lang/en/messages.js';
import { HttpError } from '../middleware/errorHandler.js';
import { UserModel } from '../models/UserModel.js';
import { isValidEmail, isValidPassword, normalizeEmail, UserService } from './UserService.js';

const userModel = new UserModel();
const userService = new UserService();

export class AuthService {
  static COOKIE_NAME = 'token';

  // Client and API are on different sites in production, so the cookie needs SameSite=None + Secure.
  // Locally both run on localhost (plain http), where Lax works and Secure would be rejected by some browsers.
  static COOKIE_OPTIONS = {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: '/',
  };

  register(email, password) {
    return userService.create({ email, password });
  }

  async login(email, password) {
    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail) || !isValidPassword(password)) {
      throw new HttpError(400, messages.auth.invalidInput);
    }
    const user = await userModel.findByEmail(normalizedEmail);
    // Same message whether the email or the password was wrong, so attackers can't tell which.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new HttpError(401, messages.auth.invalidCredentials);
    }
    const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });
    return { user: { id: user.id, email: user.email, role: user.role }, token };
  }

  // Returns the token's payload, or null if it's missing, expired or tampered with.
  verifyToken(token) {
    if (!token) return null;
    try {
      return jwt.verify(token, config.jwtSecret);
    } catch {
      return null;
    }
  }
}
