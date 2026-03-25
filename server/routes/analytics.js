import express from 'express';
import { query } from '../db/connection.js';

const router = express.Router();

// Get vendor performance analytics
router.get('/vendor-performance', async (req, res) => {
  try {
    const { period = '6m', vendorId } = req.query;
    
    let interval = '6 months';
    if (period === '3m') interval = '3 months';
    if (period === '12m') interval = '12 months';
    
    const whereClause = vendorId ? 'AND pm.vendor_id = $1' : '';
    const params = vendorId ? [vendorId] : [];
    
    const result = await query(`
      SELECT 
        v.id,
        v.name,
        v.category,
        AVG(pm.delivery_timeliness) as avg_delivery,
        AVG(pm.quality_score) as avg_quality,
        AVG(pm.responsiveness_score) as avg_responsiveness,
        AVG(pm.sla_compliance) as avg_sla,
        SUM(pm.incidents_count) as total_incidents,
        COUNT(pm.id) as data_points
      FROM vendors v
      LEFT JOIN performance_metrics pm ON v.id = pm.vendor_id
        AND pm.metric_date >= CURRENT_DATE - INTERVAL '${interval}'
      WHERE v.status = 'active' ${whereClause}
      GROUP BY v.id, v.name, v.category
      ORDER BY avg_sla DESC NULLS LAST
    `, params);
    
    res.json({
      period,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching vendor performance analytics:', error);
    res.status(500).json({ error: 'Failed to fetch vendor performance data' });
  }
});

// Get spend analytics
router.get('/spend-analytics', async (req, res) => {
  try {
    const { period = '12m', groupBy = 'vendor' } = req.query;
    
    let interval = '12 months';
    if (period === '6m') interval = '6 months';
    if (period === '3m') interval = '3 months';
    
    let groupByClause, selectClause;
    
    if (groupBy === 'category') {
      selectClause = 'v.category as group_name';
      groupByClause = 'v.category';
    } else if (groupBy === 'department') {
      selectClause = 't.department as group_name';
      groupByClause = 't.department';
    } else {
      selectClause = 'v.name as group_name';
      groupByClause = 'v.id, v.name';
    }
    
    const result = await query(`
      SELECT 
        ${selectClause},
        SUM(t.amount) as total_spend,
        COUNT(t.id) as transaction_count,
        AVG(t.amount) as avg_transaction,
        MIN(t.transaction_date) as first_transaction,
        MAX(t.transaction_date) as last_transaction
      FROM transactions t
      JOIN vendors v ON t.vendor_id = v.id
      WHERE t.transaction_date >= CURRENT_DATE - INTERVAL '${interval}'
      GROUP BY ${groupByClause}
      ORDER BY total_spend DESC
      LIMIT 20
    `);
    
    res.json({
      period,
      groupBy,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching spend analytics:', error);
    res.status(500).json({ error: 'Failed to fetch spend data' });
  }
});

// Get spend trend over time
router.get('/spend-trend', async (req, res) => {
  try {
    const { period = '12m', interval = 'month' } = req.query;
    
    let periodInterval = '12 months';
    if (period === '6m') periodInterval = '6 months';
    if (period === '3m') periodInterval = '3 months';
    
    let truncFunc = 'month';
    if (interval === 'week') truncFunc = 'week';
    if (interval === 'quarter') truncFunc = 'quarter';
    
    const result = await query(`
      SELECT 
        DATE_TRUNC('${truncFunc}', transaction_date) as period,
        SUM(amount) as total_spend,
        COUNT(id) as transaction_count,
        COUNT(DISTINCT vendor_id) as unique_vendors
      FROM transactions
      WHERE transaction_date >= CURRENT_DATE - INTERVAL '${periodInterval}'
      GROUP BY DATE_TRUNC('${truncFunc}', transaction_date)
      ORDER BY period ASC
    `);
    
    res.json({
      period,
      interval,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching spend trend:', error);
    res.status(500).json({ error: 'Failed to fetch spend trend data' });
  }
});

// Get risk distribution
router.get('/risk-distribution', async (req, res) => {
  try {
    const result = await query(`
      WITH latest_assessments AS (
        SELECT DISTINCT ON (vendor_id)
          vendor_id,
          risk_level,
          overall_risk_score
        FROM risk_assessments
        ORDER BY vendor_id, assessment_date DESC
      )
      SELECT 
        risk_level,
        COUNT(*) as vendor_count,
        AVG(overall_risk_score) as avg_score,
        MIN(overall_risk_score) as min_score,
        MAX(overall_risk_score) as max_score
      FROM latest_assessments
      GROUP BY risk_level
      ORDER BY 
        CASE risk_level
          WHEN 'critical' THEN 1
          WHEN 'high' THEN 2
          WHEN 'medium' THEN 3
          WHEN 'low' THEN 4
        END
    `);
    
    res.json({
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching risk distribution:', error);
    res.status(500).json({ error: 'Failed to fetch risk distribution data' });
  }
});

// Get contract status summary
router.get('/contract-status', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        status,
        COUNT(*) as count,
        SUM(total_value) as total_value,
        AVG(total_value) as avg_value
      FROM contracts
      GROUP BY status
      ORDER BY count DESC
    `);
    
    const expiringResult = await query(`
      SELECT 
        COUNT(*) as count,
        SUM(total_value) as total_value
      FROM contracts
      WHERE status = 'active'
        AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '90 days'
    `);
    
    res.json({
      statusBreakdown: result.rows,
      expiringSoon: expiringResult.rows[0]
    });
  } catch (error) {
    console.error('Error fetching contract status:', error);
    res.status(500).json({ error: 'Failed to fetch contract status data' });
  }
});

// Get predictive spend forecast
router.get('/spend-forecast', async (req, res) => {
  try {
    const { months = 6 } = req.query;
    
    // Simple linear regression forecast based on historical data
    const historicalResult = await query(`
      SELECT 
        DATE_TRUNC('month', transaction_date) as month,
        SUM(amount) as total_spend
      FROM transactions
      WHERE transaction_date >= CURRENT_DATE - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', transaction_date)
      ORDER BY month ASC
    `);
    
    const historical = historicalResult.rows;
    
    // Calculate trend (simplified linear regression)
    if (historical.length < 3) {
      return res.json({
        forecast: [],
        confidence: 'low',
        message: 'Insufficient historical data for forecast'
      });
    }
    
    const n = historical.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    
    historical.forEach((point, idx) => {
      const x = idx;
      const y = parseFloat(point.total_spend);
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    });
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Generate forecast
    const forecast = [];
    for (let i = 0; i < parseInt(months); i++) {
      const x = n + i;
      const predictedSpend = slope * x + intercept;
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + i + 1);
      
      forecast.push({
        month: futureDate.toISOString().split('T')[0].substring(0, 7),
        predicted_spend: Math.max(0, Math.round(predictedSpend * 100) / 100),
        confidence: i < 3 ? 'high' : i < 6 ? 'medium' : 'low'
      });
    }
    
    res.json({
      historical: historical.map(h => ({
        month: h.month.toISOString().split('T')[0].substring(0, 7),
        actual_spend: parseFloat(h.total_spend)
      })),
      forecast,
      trend: slope > 0 ? 'increasing' : 'decreasing',
      trendRate: Math.abs(slope).toFixed(2)
    });
  } catch (error) {
    console.error('Error generating spend forecast:', error);
    res.status(500).json({ error: 'Failed to generate spend forecast' });
  }
});

export default router;
