// Verifies the JWT, loads the user from the database and sets req.user, then reports the
// user's free-call usage in the response headers (every authenticated request is a counted one).
// Reading the database (not just the token) means a deleted account or a changed role
// takes effect on the next request instead of when the token expires.
// This file was written with help from Claude Code.
import { messages } from '../lang/en/messages.js';
import { UserModel } from '../models/UserModel.js';
import { AuthService } from '../services/AuthService.js';
import { UsageService } from '../services/UsageService.js';
import { HttpError } from './errorHandler.js';

const authService = new AuthService();
const userModel = new UserModel();
const usageService = new UsageService();

export async function authenticate(req, res, next) {
  const payload = authService.verifyToken(req.cookies?.[AuthService.COOKIE_NAME]);
  const user = payload ? await userModel.findById(payload.id) : null;
  if (!user) {
    return next(new HttpError(401, messages.auth.notAuthenticated));
  }
  req.user = { id: user.id, email: user.email, role: user.role };
  await usageService.reportUsage(req, res);
  next();
}
