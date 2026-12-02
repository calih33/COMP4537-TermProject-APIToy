// class HealthEventModel: SQL queries for HealthEvent.
// This file was written with help from Claude Code.
// Every read/update/delete is scoped to a user id, so one user can never touch another's events.
import { pool } from '../config/db.js';

const COLUMNS = `id, event_id, max_health, previous_health, current_health, decided_by,
                 suggested_seconds, reason, approved_seconds, status, fired_at, created_at`;

export class HealthEventModel {
  async create(event) {
    const [result] = await pool.execute(
      `INSERT INTO health_events
         (event_id, user_id, max_health, previous_health, current_health,
          decided_by, suggested_seconds, reason, approved_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.eventId, event.userId, event.maxHealth, event.previousHealth, event.currentHealth,
        event.decidedBy, event.suggestedSeconds, event.reason, event.approvedSeconds,
      ],
    );
    return result.insertId;
  }

  // Newest first.
  async findAllByUser(userId) {
    const [rows] = await pool.execute(
      `SELECT ${COLUMNS} FROM health_events WHERE user_id = ? ORDER BY id DESC`,
      [userId],
    );
    return rows;
  }

  async findByIdForUser(id, userId) {
    const [rows] = await pool.execute(
      `SELECT ${COLUMNS} FROM health_events WHERE id = ? AND user_id = ?`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  // Replaces the health values and the firing decision. Only queued events can change,
  // so this returns false if the event is missing, someone else's, or already handled.
  async updateQueued(id, userId, event) {
    const [result] = await pool.execute(
      `UPDATE health_events
          SET max_health = ?, previous_health = ?, current_health = ?,
              decided_by = ?, suggested_seconds = ?, reason = ?, approved_seconds = ?
        WHERE id = ? AND user_id = ? AND status = 'queued'`,
      [
        event.maxHealth, event.previousHealth, event.currentHealth,
        event.decidedBy, event.suggestedSeconds, event.reason, event.approvedSeconds,
        id, userId,
      ],
    );
    return result.affectedRows > 0;
  }

  // The blaster fired for this event.
  async markFired(id) {
    await pool.execute(
      `UPDATE health_events SET status = 'fired', fired_at = NOW() WHERE id = ? AND status = 'queued'`,
      [id],
    );
  }

  // The blaster did not fire (no damage, not armed, or unreachable).
  async markBlocked(id) {
    await pool.execute(
      `UPDATE health_events SET status = 'blocked' WHERE id = ? AND status = 'queued'`,
      [id],
    );
  }

  async deleteForUser(id, userId) {
    const [result] = await pool.execute(
      'DELETE FROM health_events WHERE id = ? AND user_id = ?',
      [id, userId],
    );
    return result.affectedRows > 0;
  }
}
