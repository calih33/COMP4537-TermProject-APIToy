// class HealthEventController: request/response handling for HealthEvent endpoints.
// This file was written with help from Claude Code.
// Users only ever see and change their own events (req.user is set by the authenticate middleware).
import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import { messages } from '../lang/en/messages.js';
import { HttpError } from '../middleware/errorHandler.js';
import { HealthEventModel } from '../models/HealthEventModel.js';
import { AiDecisionService } from '../services/AiDecisionService.js';
import { SafetyChecker } from '../services/SafetyChecker.js';
import { parseId } from '../utils/parseId.js';

const DEFAULT_MAX_HEALTH = 100;

const aiDecisionService = new AiDecisionService();
const safetyChecker = new SafetyChecker();
const healthEventModel = new HealthEventModel();

// Reads { previousHealth, currentHealth, maxHealth? } from the body, or throws a 400.
function readHealthValues(body) {
  const { previousHealth, currentHealth } = body ?? {};
  const maxHealth = body?.maxHealth ?? DEFAULT_MAX_HEALTH;
  const isValid =
    [maxHealth, previousHealth, currentHealth].every(Number.isInteger) &&
    maxHealth > 0 &&
    previousHealth <= maxHealth &&
    currentHealth >= 0 &&
    currentHealth <= previousHealth;
  if (!isValid) throw new HttpError(400, messages.healthEvents.invalidHealth);
  return { maxHealth, previousHealth, currentHealth };
}

// Jev suggests a firing time, then the safety check caps it.
async function decideFiring(health) {
  const decision = await aiDecisionService.decideFireDuration(health);
  const { approvedSeconds, wasCapped } = safetyChecker.approveFireDuration(decision.seconds);
  const reason = wasCapped
    ? decision.reason + messages.healthEvents.capped(config.maxFireSeconds)
    : decision.reason;
  return { decidedBy: decision.decidedBy, suggestedSeconds: decision.seconds, reason, approvedSeconds };
}

function toEvent(row) {
  return {
    id: row.id,
    eventId: row.event_id,
    maxHealth: row.max_health,
    previousHealth: row.previous_health,
    currentHealth: row.current_health,
    healthLost: row.previous_health - row.current_health,
    suggestedSeconds: Number(row.suggested_seconds), // DECIMAL columns come back as strings
    approvedSeconds: Number(row.approved_seconds),
    decidedBy: row.decided_by,
    reason: row.reason,
    status: row.status,
    firedAt: row.fired_at,
    createdAt: row.created_at,
  };
}

async function findOwnEvent(req) {
  const id = parseId(req.params.id, messages.healthEvents.notFound);
  const row = await healthEventModel.findByIdForUser(id, req.user.id);
  if (!row) throw new HttpError(404, messages.healthEvents.notFound);
  return row;
}

export class HealthEventController {
  async list(req, res) {
    const rows = await healthEventModel.findAllByUser(req.user.id);
    res.json({ events: rows.map(toEvent) });
  }

  async get(req, res) {
    res.json({ event: toEvent(await findOwnEvent(req)) });
  }

  // POST /health-events: { previousHealth, currentHealth, maxHealth? }
  async create(req, res) {
    const health = readHealthValues(req.body);
    const firing = await decideFiring(health);
    const id = await healthEventModel.create({
      eventId: randomUUID(),
      userId: req.user.id,
      ...health,
      ...firing,
    });
    const row = await healthEventModel.findByIdForUser(id, req.user.id);
    res.status(201).json({ event: toEvent(row) });
  }

  // PUT /health-events/:id: same body as POST. Jev decides again for the new values.
  // Only events still waiting in the queue can change; fired or blocked ones are history.
  async update(req, res) {
    const existing = await findOwnEvent(req);
    if (existing.status !== 'queued') throw new HttpError(409, messages.healthEvents.notEditable);

    const health = readHealthValues(req.body);
    const firing = await decideFiring(health);
    // The status is checked again in the UPDATE in case the blaster fired while Jev was deciding.
    const updated = await healthEventModel.updateQueued(existing.id, req.user.id, { ...health, ...firing });
    if (!updated) throw new HttpError(409, messages.healthEvents.notEditable);

    const row = await healthEventModel.findByIdForUser(existing.id, req.user.id);
    res.json({ event: toEvent(row) });
  }

  async remove(req, res) {
    const id = parseId(req.params.id, messages.healthEvents.notFound);
    const deleted = await healthEventModel.deleteForUser(id, req.user.id);
    if (!deleted) throw new HttpError(404, messages.healthEvents.notFound);
    res.status(204).end();
  }
}
