// class AdminController: request/response handling for Admin endpoints.
// This file was written with help from Claude Code.
import { messages } from '../lang/en/messages.js';
import { HttpError } from '../middleware/errorHandler.js';
import { UsageModel } from '../models/UsageModel.js';
import { UserModel } from '../models/UserModel.js';
import { UserService } from '../services/UserService.js';
import { parseId } from '../utils/parseId.js';

const userModel = new UserModel();
const usageModel = new UsageModel();
const userService = new UserService();

function toAdminUser(row) {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
    totalRequests: Number(row.total_requests),
  };
}

async function findAdminUser(id) {
  const row = await userModel.findByIdWithUsage(id);
  if (!row) throw new HttpError(404, messages.users.notFound);
  return toAdminUser(row);
}

export class AdminController {
  async listUsers(req, res) {
    const rows = await userModel.findAllWithUsage();
    res.json({ users: rows.map(toAdminUser) });
  }

  async getUser(req, res) {
    const id = parseId(req.params.id, messages.users.notFound);
    res.json({ user: await findAdminUser(id) });
  }

  // POST /admin/users: { email, password, role? }
  async createUser(req, res) {
    const { email, password, role } = req.body ?? {};
    const { id } = await userService.create({ email, password, role });
    res.status(201).json({ user: await findAdminUser(id) });
  }

  // PATCH /admin/users/:id: any of { email, password, role }
  async updateUser(req, res) {
    const id = parseId(req.params.id, messages.users.notFound);
    const { email, password, role } = req.body ?? {};
    await userService.update(id, { email, password, role });
    res.json({ user: await findAdminUser(id) });
  }

  async deleteUser(req, res) {
    const id = parseId(req.params.id, messages.users.notFound);
    await userService.delete(id);
    res.status(204).end();
  }

  async getStats(req, res) {
    const rows = await usageModel.countByEndpoint();
    res.json({
      stats: rows.map((row) => ({
        method: row.method,
        endpoint: row.endpoint,
        requests: Number(row.requests),
      })),
    });
  }
}
