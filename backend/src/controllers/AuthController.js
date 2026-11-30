// class AuthController: request/response handling for Auth endpoints.
// This file was written with help from Claude Code.
import { messages } from '../lang/en/messages.js';
import { AuthService } from '../services/AuthService.js';

const authService = new AuthService();
const ONE_HOUR_MS = 60 * 60 * 1000;

export class AuthController {
  async register(req, res) {
    const user = await authService.register(req.body?.email, req.body?.password);
    res.status(201).json({ user });
  }

  async login(req, res) {
    const { user, token } = await authService.login(req.body?.email, req.body?.password);
    res.cookie(AuthService.COOKIE_NAME, token, { ...AuthService.COOKIE_OPTIONS, maxAge: ONE_HOUR_MS });
    res.json({ user });
  }

  logout(req, res) {
    res.clearCookie(AuthService.COOKIE_NAME, AuthService.COOKIE_OPTIONS);
    res.json({ message: messages.auth.loggedOut });
  }
}
