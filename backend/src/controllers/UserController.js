// class UserController: request/response handling for the logged-in user's own account.
// This file was written with help from Claude Code.
import { AuthService } from '../services/AuthService.js';
import { UserService } from '../services/UserService.js';

const userService = new UserService();

export class UserController {
  // GET /users/me: who is logged in and their free-call usage
  // (authenticate already read both from the database).
  getMe(req, res) {
    const { id, email, role } = req.user;
    const { used, limit, exhausted } = req.usage;
    res.json({
      user: { id, email, role, totalRequests: used, freeCallLimit: limit, freeCallsExhausted: exhausted },
    });
  }

  // PATCH /users/me: { currentPassword, email?, newPassword? }. Role can't be changed here.
  async updateMe(req, res) {
    const { currentPassword, email, newPassword } = req.body ?? {};
    await userService.verifyPassword(req.user.id, currentPassword);
    const user = await userService.update(req.user.id, { email, password: newPassword });
    res.json({ user });
  }

  // DELETE /users/me: { currentPassword }. Deletes the account and logs out.
  async deleteMe(req, res) {
    await userService.verifyPassword(req.user.id, req.body?.currentPassword);
    await userService.delete(req.user.id);
    res.clearCookie(AuthService.COOKIE_NAME, AuthService.COOKIE_OPTIONS);
    // The account is gone, so trackUsage records this request without a user id
    // (api_usage.user_id references users, and the row would be rejected otherwise).
    req.user = undefined;
    res.status(204).end();
  }
}
