// class UsageService: decides which requests count towards a user's free API calls,
// records them, and reports how many of the free calls each user has used.
// This file was written with help from Claude Code.
import { config } from '../config/env.js';
import { UsageModel } from '../models/UsageModel.js';

const usageModel = new UsageModel();

// Logged-in requests that don't count. Checking who is logged in happens on every page load.
// Register, login and logout never count either: they don't identify a user (no req.user).
const UNCOUNTED = new Set(['GET /api/v1/users/me']);

// Response headers that tell the client where it stands. Listed in CORS exposedHeaders
// so the browser lets the client read them.
export const USAGE_HEADERS = {
  used: 'X-Api-Calls-Used',
  limit: 'X-Free-Calls-Limit',
  exhausted: 'X-Free-Calls-Exhausted',
};

export class UsageService {
  // Path with numeric ids replaced by ":id", so /health-events/4 and /health-events/9 group together.
  endpointOf(req) {
    return req.originalUrl.split('?')[0].replace(/\/\d+(?=\/|$)/g, '/:id');
  }

  // Whether this request can count towards a user (it still only counts if someone is logged in).
  isCountable(req) {
    return !UNCOUNTED.has(`${req.method} ${this.endpointOf(req)}`);
  }

  // Stores one request for the admin statistics, and for the user's count when req.user is set.
  record(req, statusCode) {
    return usageModel.record({
      userId: req.user?.id ?? null,
      method: req.method,
      endpoint: this.endpointOf(req),
      statusCode,
    });
  }

  // used: calls so far (including the current request if it counts), plus the limit.
  async summarize(userId, includeCurrentRequest = false) {
    const used = (await usageModel.countByUser(userId)) + (includeCurrentRequest ? 1 : 0);
    const limit = config.freeApiCalls;
    return { used, limit, exhausted: used >= limit };
  }

  // Called for every authenticated request: works out the user's usage including this request,
  // puts it on req.usage and in the response headers. The request itself always goes ahead;
  // going over the free allowance only produces the warning.
  async reportUsage(req, res) {
    const usage = await this.summarize(req.user.id, this.isCountable(req));
    req.usage = usage;
    res.set(USAGE_HEADERS.used, String(usage.used));
    res.set(USAGE_HEADERS.limit, String(usage.limit));
    res.set(USAGE_HEADERS.exhausted, String(usage.exhausted));
  }
}
