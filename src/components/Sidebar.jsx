import { NavLink } from 'react-router-dom';

const items = [
  ['/', 'Command Center'],
  ['/vendors', 'Vendor Matrix'],
  ['/contracts', 'Contracts'],
  ['/risk', 'Risk Radar'],
];

export default function Sidebar() {
  return (
    <aside className="sidebar glass">
      <div>
        <p className="eyebrow">Procurement OS</p>
        <h1>Vendor Pulse</h1>
        <p className="muted">Enterprise vendor intelligence for sourcing, compliance, and risk.</p>
      </div>
      <nav>
        {items.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-card">
        <span className="dot" /> Live monitoring enabled
      </div>
    </aside>
  );
}
