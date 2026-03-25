import express from 'express';
import { query } from '../db/connection.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { userId = 1, unreadOnly } = req.query;
    const result = await query(
      `SELECT * FROM notifications WHERE user_id = $1 ${unreadOnly === 'true' ? 'AND read = false' : ''} ORDER BY created_at DESC LIMIT 100`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const result = await query(
      'UPDATE notifications SET read = true WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Notification not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

export default router;
