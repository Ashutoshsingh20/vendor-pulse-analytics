import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

export default function Vendors() {
  const [vendors, setVendors] = useState([]);

  useEffect(() => { api.getVendors().then(setVendors).catch(console.error); }, []);

  return (
    <section className="panel glass">
      <div className="panel-head"><h3>Vendor Matrix</h3><span className="badge">Master directory</span></div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vendor</th><th>Category</th><th>Tier</th><th>Contracts</th><th>Value</th><th>Risk</th>
            </tr>
          </thead>
          <tbody>
            {vendors.map(v => (
              <tr key={v.id}>
                <td><strong>{v.name}</strong><div className="muted small">{v.vendor_code}</div></td>
                <td>{v.category}</td>
                <td>{v.tier}</td>
                <td>{v.contract_count}</td>
                <td>${Number(v.total_contract_value || 0).toLocaleString()}</td>
                <td><span className={`risk-pill ${v.risk_level || 'medium'}`}>{v.risk_level || 'pending'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
