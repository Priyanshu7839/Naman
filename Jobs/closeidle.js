import { pool } from '../db.js';

export function startIdleJob() {
  setInterval(async () => {
    try {
      await pool.query(
        `UPDATE sessions SET status = 'closed', closed_reason = 'timeout'
          WHERE status = 'active' AND last_activity < now() - interval '10 minutes'`
      );
    } catch (e) {
      console.error('idle job failed', e.message);
    }
  }, 60_000);
}