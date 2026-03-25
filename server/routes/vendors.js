import express from 'express';
import { query } from '../db/connection.js';

const router = express.Router();

// Get all vendors with optional filters
router.get('/', async (req, res) => {
  try {
    const { status, category, tier, search } = req.query;
    
    let whereConditions = [];
    let params = [];
    let paramCount = 1;
    
    if (status) {
      whereConditions.push(`status = $${paramCount++}`);
      params.push(status);
    }
    if (category) {
      whereConditions.push(`category = $${paramCount++}`);
      params.push(category);
    }
    if (tier) {
      whereConditions.push(`tier = $${paramCount++}`);
      params.push(tier);
    }
    if (search) {
      whereConditions.push(`(name ILIKE $${paramCount} OR vendor_code ILIKE $${paramCount})`);
      params.push(`%${search}%`);
      paramCount++;
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    const result = await query(`
      SELECT 
        v.*,
        COUNT(DISTINCT c.id) as contract_count,
        COALESCE(SUM(c.total_value), 0) as total_contract_value,
        (
          SELECT overall_risk_score 
          FROM risk_assessments 
          WHERE vendor_id = v.id 
          ORDER BY assessment_date DESC 
          LIMIT 1
        ) as latest_risk_score,
        (
          SELECT risk_level 
          FROM risk_assessments 
          WHERE vendor_id = v.id 
          ORDER BY assessment_date DESC 
          LIMIT 1
        ) as risk_level
      FROM vendors v
      LEFT JOIN contracts c ON v.id = c.vendor_id AND c.status = 'active'
      ${whereClause}
      GROUP BY v.id
      ORDER BY v.name ASC
    `, params);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json({ error: 'Failed to fetch vendors' });
  }
});

// Get vendor by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const vendorResult = await query('SELECT * FROM vendors WHERE id = $1', [id]);
    
    if (vendorResult.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    
    const vendor = vendorResult.rows[0];
    
    // Get contracts
    const contractsResult = await query(`
      SELECT * FROM contracts 
      WHERE vendor_id = $1 
      ORDER BY start_date DESC
    `, [id]);
    
    // Get recent risk assessments
    const riskResult = await query(`
      SELECT * FROM risk_assessments 
      WHERE vendor_id = $1 
      ORDER BY assessment_date DESC 
      LIMIT 5
    `, [id]);
    
    // Get performance metrics
    const performanceResult = await query(`
      SELECT * FROM performance_metrics 
      WHERE vendor_id = $1 
      ORDER BY metric_date DESC 
      LIMIT 12
    `, [id]);
    
    // Get spend summary
    const spendResult = await query(`
      SELECT 
        COUNT(*) as transaction_count,
        SUM(amount) as total_spend,
        AVG(amount) as avg_transaction,
        MAX(transaction_date) as last_transaction_date
      FROM transactions 
      WHERE vendor_id = $1
    `, [id]);
    
    res.json({
      vendor,
      contracts: contractsResult.rows,
      riskAssessments: riskResult.rows,
      performanceMetrics: performanceResult.rows,
      spendSummary: spendResult.rows[0]
    });
  } catch (error) {
    console.error('Error fetching vendor:', error);
    res.status(500).json({ error: 'Failed to fetch vendor details' });
  }
});

// Create vendor
router.post('/', async (req, res) => {
  try {
    const {
      name, vendor_code, category, tier, contact_email,
      contact_phone, address, country, tax_id, payment_terms,
      status, onboarding_date
    } = req.body;
    
    const result = await query(`
      INSERT INTO vendors (
        name, vendor_code, category, tier, contact_email,
        contact_phone, address, country, tax_id, payment_terms,
        status, onboarding_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      name, vendor_code, category, tier || 'standard', contact_email,
      contact_phone, address, country, tax_id, payment_terms || 30,
      status || 'active', onboarding_date || new Date()
    ]);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating vendor:', error);
    res.status(500).json({ error: 'Failed to create vendor' });
  }
});

// Update vendor
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const fields = Object.keys(updates)
      .map((key, idx) => `${key} = $${idx + 2}`)
      .join(', ');
    
    const values = Object.values(updates);
    
    const result = await query(`
      UPDATE vendors 
      SET ${fields}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `, [id, ...values]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating vendor:', error);
    res.status(500).json({ error: 'Failed to update vendor' });
  }
});

// Delete vendor
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await query('DELETE FROM vendors WHERE id = $1 RETURNING id', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    
    res.json({ message: 'Vendor deleted successfully' });
  } catch (error) {
    console.error('Error deleting vendor:', error);
    res.status(500).json({ error: 'Failed to delete vendor' });
  }
});

export default router;
