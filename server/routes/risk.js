import express from 'express';
import { query } from '../db/connection.js';

const router = express.Router();

// Get latest risk assessments
router.get('/assessments', async (req, res) => {
  try {
    const { vendorId, riskLevel } = req.query;
    
    let whereConditions = ['ra.id IN (SELECT id FROM risk_assessments ra2 WHERE ra2.vendor_id = ra.vendor_id ORDER BY assessment_date DESC LIMIT 1)'];
    let params = [];
    let paramCount = 1;
    
    if (vendorId) {
      whereConditions.push(`ra.vendor_id = $${paramCount++}`);
      params.push(vendorId);
    }
    if (riskLevel) {
      whereConditions.push(`ra.risk_level = $${paramCount++}`);
      params.push(riskLevel);
    }
    
    const whereClause = 'WHERE ' + whereConditions.join(' AND ');
    
    const result = await query(`
      SELECT 
        ra.*,
        v.name as vendor_name,
        v.category as vendor_category
      FROM risk_assessments ra
      JOIN vendors v ON ra.vendor_id = v.id
      ${whereClause}
      ORDER BY ra.overall_risk_score ASC
    `, params);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching risk assessments:', error);
    res.status(500).json({ error: 'Failed to fetch risk assessments' });
  }
});

// Get risk trend for a vendor
router.get('/trend/:vendorId', async (req, res) => {
  try {
    const { vendorId } = req.params;
    
    const result = await query(`
      SELECT 
        assessment_date,
        financial_score,
        compliance_score,
        performance_score,
        cybersecurity_score,
        overall_risk_score,
        risk_level
      FROM risk_assessments
      WHERE vendor_id = $1
      ORDER BY assessment_date DESC
      LIMIT 12
    `, [vendorId]);
    
    res.json(result.rows.reverse());
  } catch (error) {
    console.error('Error fetching risk trend:', error);
    res.status(500).json({ error: 'Failed to fetch risk trend' });
  }
});

export default router;
