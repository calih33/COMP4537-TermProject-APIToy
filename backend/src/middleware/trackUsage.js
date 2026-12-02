// Records each API request (who, method, endpoint, status) in api_usage once the response is sent.
// This file was written with help from Claude Code.
import { UsageService } from '../services/UsageService.js';

const usageService = new UsageService();

export function trackUsage(req, res, next) {
  res.on('finish', () => {
    // No route matched (404s, CORS preflight, /doc/), or the request never counts: nothing to record.
    if (!req.route || !usageService.isCountable(req)) return;

    usageService
      .record(req, res.statusCode)
      .catch((err) => console.error('Failed to record API usage:', err.message));
  });
  next();
}
