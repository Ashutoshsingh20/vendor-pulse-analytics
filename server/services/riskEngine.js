import { pool } from '../db/connection.js';

export const calculateRiskScores = async () => {
  const client = await pool.connect();
  
  try {
    // Get all active vendors
    const vendorsResult = await client.query(`
      SELECT id, name FROM vendors WHERE status = 'active'
    `);
    
    for (const vendor of vendorsResult.rows) {
      const riskData = {};
      
      // Financial risk: based on spend concentration and payment delays
      const financialQuery = await client.query(`
        SELECT 
          COUNT(*) as total_transactions,
          SUM(amount) as total_spend,
          AVG(EXTRACT(DAY FROM (payment_date - transaction_date))) as avg_payment_delay
        FROM transactions
        WHERE vendor_id = $1
          AND transaction_date >= CURRENT_DATE - INTERVAL '12 months'
      `, [vendor.id]);
      
      const financial = financialQuery.rows[0];
      const paymentDelayScore = Math.max(0, 100 - (financial.avg_payment_delay || 0) * 2);
      riskData.financial_score = Math.round(paymentDelayScore * 100) / 100;
      
      // Compliance risk: based on contract compliance and certifications
      const complianceQuery = await client.query(`
        SELECT 
          COUNT(*) as total_contracts,
          SUM(CASE WHEN compliance_certified = true THEN 1 ELSE 0 END) as certified_contracts,
          SUM(CASE WHEN compliance_expiry < CURRENT_DATE THEN 1 ELSE 0 END) as expired_certifications
        FROM contracts
        WHERE vendor_id = $1 AND status = 'active'
      `, [vendor.id]);
      
      const compliance = complianceQuery.rows[0];
      const complianceRate = compliance.total_contracts > 0 
        ? (compliance.certified_contracts / compliance.total_contracts) * 100
        : 50;
      const expiryPenalty = (compliance.expired_certifications || 0) * 15;
      riskData.compliance_score = Math.max(0, Math.round((complianceRate - expiryPenalty) * 100) / 100);
      
      // Performance risk: based on recent performance metrics
      const performanceQuery = await client.query(`
        SELECT 
          AVG(delivery_timeliness) as avg_delivery,
          AVG(quality_score) as avg_quality,
          AVG(sla_compliance) as avg_sla,
          SUM(incidents_count) as total_incidents
        FROM performance_metrics
        WHERE vendor_id = $1
          AND metric_date >= CURRENT_DATE - INTERVAL '6 months'
      `, [vendor.id]);
      
      const perf = performanceQuery.rows[0];
      const perfScore = (
        (perf.avg_delivery || 80) * 0.3 +
        (perf.avg_quality || 80) * 0.4 +
        (perf.avg_sla || 80) * 0.3
      );
      const incidentPenalty = Math.min(30, (perf.total_incidents || 0) * 5);
      riskData.performance_score = Math.max(0, Math.round((perfScore - incidentPenalty) * 100) / 100);
      
      // Cybersecurity risk: simplified scoring (would integrate with real security tools)
      const cybersecurityQuery = await client.query(`
        SELECT 
          COUNT(*) as security_incidents
        FROM performance_metrics
        WHERE vendor_id = $1
          AND metric_date >= CURRENT_DATE - INTERVAL '12 months'
          AND incidents_count > 0
      `, [vendor.id]);
      
      const securityIncidents = cybersecurityQuery.rows[0].security_incidents || 0;
      riskData.cybersecurity_score = Math.max(0, 100 - (securityIncidents * 10));
      
      // Calculate overall risk score (weighted average)
      const overallScore = (
        riskData.financial_score * 0.25 +
        riskData.compliance_score * 0.30 +
        riskData.performance_score * 0.30 +
        riskData.cybersecurity_score * 0.15
      );
      
      riskData.overall_risk_score = Math.round(overallScore * 100) / 100;
      
      // Determine risk level
      let riskLevel;
      if (overallScore >= 80) riskLevel = 'low';
      else if (overallScore >= 60) riskLevel = 'medium';
      else if (overallScore >= 40) riskLevel = 'high';
      else riskLevel = 'critical';
      
      riskData.risk_level = riskLevel;
      
      // Generate findings and recommendations
      const findings = [];
      const recommendations = [];
      
      if (riskData.financial_score < 70) {
        findings.push('Payment delays detected');
        recommendations.push('Review payment terms and processes');
      }
      if (riskData.compliance_score < 70) {
        findings.push('Compliance certifications need attention');
        recommendations.push('Request updated compliance documentation');
      }
      if (riskData.performance_score < 70) {
        findings.push('Performance metrics below threshold');
        recommendations.push('Schedule vendor performance review meeting');
      }
      if (riskData.cybersecurity_score < 70) {
        findings.push('Security incidents reported');
        recommendations.push('Conduct security assessment audit');
      }
      
      riskData.findings = findings.join('; ');
      riskData.recommendations = recommendations.join('; ');
      
      // Insert risk assessment
      await client.query(`
        INSERT INTO risk_assessments (
          vendor_id, assessment_date, financial_score, compliance_score,
          performance_score, cybersecurity_score, overall_risk_score,
          risk_level, findings, recommendations
        ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
        vendor.id,
        riskData.financial_score,
        riskData.compliance_score,
        riskData.performance_score,
        riskData.cybersecurity_score,
        riskData.overall_risk_score,
        riskData.risk_level,
        riskData.findings,
        riskData.recommendations
      ]);
      
      // Create notification for high/critical risk vendors
      if (riskLevel === 'high' || riskLevel === 'critical') {
        await client.query(`
          INSERT INTO notifications (
            user_id, type, title, message, severity, entity_type, entity_id
          )
          SELECT 
            id, 'risk_alert', 
            'High Risk Vendor Detected',
            $1,
            $2,
            'vendor',
            $3
          FROM users WHERE role IN ('admin', 'procurement_manager')
        `, [
          `Vendor ${vendor.name} has been flagged as ${riskLevel} risk. Overall score: ${riskData.overall_risk_score}`,
          riskLevel === 'critical' ? 'critical' : 'warning',
          vendor.id
        ]);
      }
    }
    
    console.log(`✅ Risk scores calculated for ${vendorsResult.rows.length} vendors`);
    
  } catch (error) {
    console.error('❌ Error calculating risk scores:', error);
    throw error;
  } finally {
    client.release();
  }
};
