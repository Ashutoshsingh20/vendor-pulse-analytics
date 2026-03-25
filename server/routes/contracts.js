import express from 'express';
import { query } from '../db/connection.js';

const router = express.Router();

// Get all contracts with optional filters
router.get('/', async (req, res) => {
  try {
    const { status, vendorId, expiringDays } = req.query;
    
    let whereConditions = [];
    let params = [];
    let paramCount = 1;
    
    if (status) {
      whereConditions.push(`c.status = $${paramCount++}`);
      params.push(status);
    }
    if (vendorId) {
      whereConditions.push(`c.vendor_id = $${paramCount++}`);
      params.push(vendorId);
    }
    if (expiringDays) {
      whereConditions.push(`c.end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '${parseInt(expiringDays)} days'`);
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    const result = await query(`
      SELECT 
        c.*,
        v.name as vendor_name,
        v.category as vendor_category,
        EXTRACT(DAY FROM (c.end_date - CURRENT_DATE)) as days_until_expiry
      FROM contracts c
      JOIN vendors v ON c.vendor_id = v.id
      ${whereClause}
      ORDER BY c.end_date ASC
    `, params);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching contracts:', error);
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
});

// Create contract
router.post('/', async (req, res) => {
  try {
    const {
      vendor_id, contract_number, contract_type, start_date,
      end_date, auto_renew, renewal_notice_days, total_value,
      currency, status, compliance_certified, compliance_expiry,
      document_url
    } = req.body;
    
    const result = await query(`
      INSERT INTO contracts (
        vendor_id, contract_number, contract_type, start_date,
        end_date, auto_renew, renewal_notice_days, total_value,
        currency, status, compliance_certified, compliance_expiry,
        document_url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `, [
      vendor_id, contract_number, contract_type, start_date,
      end_date, auto_renew || false, renewal_notice_days || 90,
      total_value, currency || 'USD', status || 'active',
      compliance_certified || false, compliance_expiry, document_url
    ]);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating contract:', error);
    res.status(500).json({ error: 'Failed to create contract' });
  }
});

export default router;
