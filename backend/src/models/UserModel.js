// class UserModel: SQL queries for User.
// This file was written with help from Claude Code.
import { pool } from '../config/db.js';

// Fields update() may change, mapped to their column. Column names only ever come from here.
const UPDATABLE_COLUMNS = { email: 'email', passwordHash: 'password_hash', role: 'role' };

const SELECT_WITH_USAGE = `
  SELECT u.id, u.email, u.role, u.created_at, COUNT(a.id) AS total_requests
    FROM users u
    LEFT JOIN api_usage a ON a.user_id = u.id`;

export class UserModel {
  async findByEmail(email) {
    const [rows] = await pool.execute(
      'SELECT id, email, password_hash, role FROM users WHERE email = ?',
      [email],
    );
    return rows[0] ?? null;
  }

  async findById(id) {
    const [rows] = await pool.execute(
      'SELECT id, email, role, created_at FROM users WHERE id = ?',
      [id],
    );
    return rows[0] ?? null;
  }

  async findPasswordHash(id) {
    const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [id]);
    return rows[0]?.password_hash ?? null;
  }

  async create(email, passwordHash, role = 'user') {
    const [result] = await pool.execute(
      'INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)',
      [email, passwordHash, role],
    );
    return result.insertId;
  }

  // fields: any of { email, passwordHash, role }. Returns false if the user doesn't exist.
  async update(id, fields) {
    const changes = Object.entries(UPDATABLE_COLUMNS).filter(([key]) => fields[key] !== undefined);
    if (changes.length === 0) return true;

    const [result] = await pool.execute(
      `UPDATE users SET ${changes.map(([, column]) => `${column} = ?`).join(', ')} WHERE id = ?`,
      [...changes.map(([key]) => fields[key]), id],
    );
    return result.affectedRows > 0;
  }

  // Their api_usage rows and health_events are removed by ON DELETE CASCADE.
  async delete(id) {
    const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }

  async countAdmins() {
    const [rows] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE role = 'admin'");
    return Number(rows[0].total);
  }

  // Every user with how many API requests they've made (for the admin page).
  async findAllWithUsage() {
    const [rows] = await pool.execute(`${SELECT_WITH_USAGE} GROUP BY u.id ORDER BY u.id`);
    return rows;
  }

  async findByIdWithUsage(id) {
    const [rows] = await pool.execute(`${SELECT_WITH_USAGE} WHERE u.id = ? GROUP BY u.id`, [id]);
    return rows[0] ?? null;
  }
}
