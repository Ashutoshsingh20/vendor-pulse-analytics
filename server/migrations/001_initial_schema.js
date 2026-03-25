import { pool } from '../db/connection.js';

export const createTables = async () => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'analyst',
        department VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Vendors table
    await client.query(`
      CREATE TABLE IF NOT EXISTS vendors (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        vendor_code VARCHAR(100) UNIQUE NOT NULL,
        category VARCHAR(100) NOT NULL,
        tier VARCHAR(50) DEFAULT 'standard',
        contact_email VARCHAR(255),
        contact_phone VARCHAR(50),
        address TEXT,
        country VARCHAR(100),
        tax_id VARCHAR(100),
        payment_terms INTEGER DEFAULT 30,
        status VARCHAR(50) DEFAULT 'active',
        onboarding_date DATE,
        last_review_date DATE,
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Contracts table
    await client.query(`
      CREATE TABLE IF NOT EXISTS contracts (
        id SERIAL PRIMARY KEY,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE CASCADE,
        contract_number VARCHAR(100) UNIQUE NOT NULL,
        contract_type VARCHAR(100) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        auto_renew BOOLEAN DEFAULT false,
        renewal_notice_days INTEGER DEFAULT 90,
        total_value DECIMAL(15, 2),
        currency VARCHAR(10) DEFAULT 'USD',
        status VARCHAR(50) DEFAULT 'active',
        compliance_certified BOOLEAN DEFAULT false,
        compliance_expiry DATE,
        document_url TEXT,
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Transactions table (spend tracking)
    await client.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE CASCADE,
        contract_id INTEGER REFERENCES contracts(id) ON DELETE SET NULL,
        transaction_date DATE NOT NULL,
        invoice_number VARCHAR(100),
        amount DECIMAL(15, 2) NOT NULL,
        currency VARCHAR(10) DEFAULT 'USD',
        category VARCHAR(100),
        department VARCHAR(100),
        payment_status VARCHAR(50) DEFAULT 'pending',
        payment_date DATE,
        notes TEXT,
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Risk assessments table
    await client.query(`
      CREATE TABLE IF NOT EXISTS risk_assessments (
        id SERIAL PRIMARY KEY,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE CASCADE,
        assessment_date DATE NOT NULL,
        financial_score DECIMAL(5, 2),
        compliance_score DECIMAL(5, 2),
        performance_score DECIMAL(5, 2),
        cybersecurity_score DECIMAL(5, 2),
        overall_risk_score DECIMAL(5, 2) NOT NULL,
        risk_level VARCHAR(50) NOT NULL,
        findings TEXT,
        recommendations TEXT,
        assessed_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Performance metrics table
    await client.query(`
      CREATE TABLE IF NOT EXISTS performance_metrics (
        id SERIAL PRIMARY KEY,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE CASCADE,
        metric_date DATE NOT NULL,
        delivery_timeliness DECIMAL(5, 2),
        quality_score DECIMAL(5, 2),
        responsiveness_score DECIMAL(5, 2),
        innovation_score DECIMAL(5, 2),
        incidents_count INTEGER DEFAULT 0,
        sla_compliance DECIMAL(5, 2),
        notes TEXT,
        recorded_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Notifications table
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        type VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        severity VARCHAR(50) DEFAULT 'info',
        entity_type VARCHAR(50),
        entity_id INTEGER,
        read BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Audit log table
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER,
        changes JSONB,
        ip_address VARCHAR(50),
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Create indexes for performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_vendors_status ON vendors(status);
      CREATE INDEX IF NOT EXISTS idx_vendors_category ON vendors(category);
      CREATE INDEX IF NOT EXISTS idx_contracts_vendor_id ON contracts(vendor_id);
      CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts(status);
      CREATE INDEX IF NOT EXISTS idx_contracts_end_date ON contracts(end_date);
      CREATE INDEX IF NOT EXISTS idx_transactions_vendor_id ON transactions(vendor_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
      CREATE INDEX IF NOT EXISTS idx_risk_vendor_id ON risk_assessments(vendor_id);
      CREATE INDEX IF NOT EXISTS idx_performance_vendor_id ON performance_metrics(vendor_id);
      CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, read);
    `);
    
    await client.query('COMMIT');
    console.log('✅ Database schema created successfully');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error creating database schema:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Run migration if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  createTables()
    .then(() => {
      console.log('Migration completed');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
