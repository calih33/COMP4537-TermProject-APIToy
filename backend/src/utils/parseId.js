// Turns a :id route parameter into a positive integer, or throws a 404 with the given message.
// This file was written with help from Claude Code.
import { HttpError } from '../middleware/errorHandler.js';

export function parseId(value, notFoundMessage) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(404, notFoundMessage);
  }
  return id;
}
