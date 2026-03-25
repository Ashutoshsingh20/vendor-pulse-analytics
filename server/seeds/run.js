import bcrypt from 'bcryptjs';
import { pool } from '../db/connection.js';

const seed = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const password = await bcrypt.hash('demo1234', 10);
    await client.query(`
      INSERT INTO users (email, password_hash, full_name, role, department)
      VALUES
      ('admin@vendorpulse.com', $1, 'Naina Kapoor', 'admin', 'Procurement'),
      ('manager@vendorpulse.com', $1, 'Rahul Menon', 'procurement_manager', 'Strategic Sourcing')
      ON CONFLICT (email) DO NOTHING
    `, [password]);

    await client.query(`
      INSERT INTO vendors (name, vendor_code, category, tier, contact_email, country, payment_terms, status, onboarding_date)
      VALUES
      ('Northstar Logistics', 'VND-1001', 'Logistics', 'enterprise', 'ops@northstarlogistics.com', 'Singapore', 30, 'active', CURRENT_DATE - INTERVAL '540 days'),
      ('Apex Components', 'VND-1002', 'Manufacturing', 'strategic', 'sales@apexcomponents.com', 'Germany', 45, 'active', CURRENT_DATE - INTERVAL '420 days'),
      ('BluePeak Cloud Infra', 'VND-1003', 'IT Services', 'enterprise', 'partners@bluepeakcloud.com', 'United States', 30, 'active', CURRENT_DATE - INTERVAL '365 days'),
      ('Harbor Office Systems', 'VND-1004', 'Facilities', 'standard', 'hello@harboroffice.com', 'India', 21, 'active', CURRENT_DATE - INTERVAL '210 days')
      ON CONFLICT (vendor_code) DO NOTHING
    `);

    await client.query(`
      INSERT INTO contracts (vendor_id, contract_number, contract_type, start_date, end_date, auto_renew, renewal_notice_days, total_value, currency, status, compliance_certified, compliance_expiry)
      SELECT id, 'CNT-' || vendor_code, 'Master Services Agreement', CURRENT_DATE - INTERVAL '200 days', CURRENT_DATE + ((id * 25) || ' days')::interval, id % 2 = 0, 90, (id * 85000)::decimal, 'USD', 'active', true, CURRENT_DATE + ((id * 20) || ' days')::interval
      FROM vendors
      ON CONFLICT (contract_number) DO NOTHING
    `);

    await client.query(`
      INSERT INTO transactions (vendor_id, contract_id, transaction_date, invoice_number, amount, currency, category, department, payment_status, payment_date)
      SELECT
        v.id,
        c.id,
        CURRENT_DATE - ((g.n * 12 + v.id) || ' days')::interval,
        'INV-' || v.id || '-' || g.n,
        (2500 + (g.n * 320) + (v.id * 800))::decimal,
        'USD',
        v.category,
        CASE WHEN v.id % 2 = 0 THEN 'Operations' ELSE 'Technology' END,
        'paid',
        CURRENT_DATE - ((g.n * 12 + v.id - 6) || ' days')::interval
      FROM vendors v
      JOIN contracts c ON c.vendor_id = v.id
      CROSS JOIN generate_series(1, 18) AS g(n)
      WHERE NOT EXISTS (SELECT 1 FROM transactions t WHERE t.invoice_number = 'INV-' || v.id || '-' || g.n)
    `);

    await client.query(`
      INSERT INTO performance_metrics (vendor_id, metric_date, delivery_timeliness, quality_score, responsiveness_score, innovation_score, incidents_count, sla_compliance, notes)
      SELECT
        v.id,
        CURRENT_DATE - ((g.n * 28) || ' days')::interval,
        72 + ((v.id * 3 + g.n) % 20),
        74 + ((v.id * 5 + g.n) % 18),
        68 + ((v.id * 2 + g.n) % 25),
        60 + ((v.id * 7 + g.n) % 30),
        (v.id + g.n) % 3,
        70 + ((v.id * 4 + g.n) % 22),
        'Synthetic seeded KPI snapshot'
      FROM vendors v
      CROSS JOIN generate_series(1, 8) AS g(n)
      WHERE NOT EXISTS (
        SELECT 1 FROM performance_metrics pm
        WHERE pm.vendor_id = v.id AND pm.metric_date = CURRENT_DATE - ((g.n * 28) || ' days')::interval
      )
    `);

    await client.query('COMMIT');
    console.log('Seed completed');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
};

seed();
