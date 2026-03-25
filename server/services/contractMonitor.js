import { pool } from '../db/connection.js';

export const checkContractExpirations = async () => {
  const client = await pool.connect();
  
  try {
    // Find contracts expiring in the next 90 days
    const expiringContracts = await client.query(`
      SELECT 
        c.id,
        c.contract_number,
        c.end_date,
        c.total_value,
        c.auto_renew,
        c.renewal_notice_days,
        v.name as vendor_name,
        v.id as vendor_id
      FROM contracts c
      JOIN vendors v ON c.vendor_id = v.id
      WHERE c.status = 'active'
        AND c.end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '90 days'
      ORDER BY c.end_date ASC
    `);
    
    for (const contract of expiringContracts.rows) {
      const daysUntilExpiry = Math.ceil(
        (new Date(contract.end_date) - new Date()) / (1000 * 60 * 60 * 24)
      );
      
      let severity = 'info';
      let message = '';
      
      if (daysUntilExpiry <= 30) {
        severity = 'critical';
        message = `URGENT: Contract ${contract.contract_number} with ${contract.vendor_name} expires in ${daysUntilExpiry} days (${contract.end_date.toISOString().split('T')[0]}).`;
      } else if (daysUntilExpiry <= 60) {
        severity = 'warning';
        message = `Contract ${contract.contract_number} with ${contract.vendor_name} expires in ${daysUntilExpiry} days (${contract.end_date.toISOString().split('T')[0]}).`;
      } else {
        severity = 'info';
        message = `Contract ${contract.contract_number} with ${contract.vendor_name} will expire in ${daysUntilExpiry} days (${contract.end_date.toISOString().split('T')[0]}).`;
      }
      
      if (contract.auto_renew) {
        message += ' Auto-renewal is enabled.';
      } else {
        message += ' Action required: renewal decision needed.';
      }
      
      // Check if notification already exists for this contract in the last 7 days
      const existingNotification = await client.query(`
        SELECT id FROM notifications
        WHERE entity_type = 'contract'
          AND entity_id = $1
          AND type = 'contract_expiry'
          AND created_at >= CURRENT_DATE - INTERVAL '7 days'
      `, [contract.id]);
      
      if (existingNotification.rows.length === 0) {
        // Create notification for procurement managers
        await client.query(`
          INSERT INTO notifications (
            user_id, type, title, message, severity, entity_type, entity_id
          )
          SELECT 
            id, 'contract_expiry',
            'Contract Expiration Alert',
            $1,
            $2,
            'contract',
            $3
          FROM users WHERE role IN ('admin', 'procurement_manager', 'contract_manager')
        `, [message, severity, contract.id]);
      }
    }
    
    // Check for compliance certifications expiring soon
    const expiringCompliance = await client.query(`
      SELECT 
        c.id,
        c.contract_number,
        c.compliance_expiry,
        v.name as vendor_name,
        v.id as vendor_id
      FROM contracts c
      JOIN vendors v ON c.vendor_id = v.id
      WHERE c.status = 'active'
        AND c.compliance_certified = true
        AND c.compliance_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '60 days'
    `);
    
    for (const contract of expiringCompliance.rows) {
      const daysUntilExpiry = Math.ceil(
        (new Date(contract.compliance_expiry) - new Date()) / (1000 * 60 * 60 * 24)
      );
      
      const severity = daysUntilExpiry <= 30 ? 'warning' : 'info';
      const message = `Compliance certification for contract ${contract.contract_number} (${contract.vendor_name}) expires in ${daysUntilExpiry} days. Renewal required.`;
      
      await client.query(`
        INSERT INTO notifications (
          user_id, type, title, message, severity, entity_type, entity_id
        )
        SELECT 
          id, 'compliance_expiry',
          'Compliance Certification Expiring',
          $1,
          $2,
          'contract',
          $3
        FROM users WHERE role IN ('admin', 'compliance_officer', 'procurement_manager')
      `, [message, severity, contract.id]);
    }
    
    console.log(`✅ Contract expiration check completed. Found ${expiringContracts.rows.length} expiring contracts and ${expiringCompliance.rows.length} expiring compliance certifications.`);
    
  } catch (error) {
    console.error('❌ Error checking contract expirations:', error);
    throw error;
  } finally {
    client.release();
  }
};
