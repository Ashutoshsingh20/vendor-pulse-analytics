import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import StatCard from '../components/StatCard.jsx';
import { SpendTrendChart, RiskPie, SpendBar, ForecastLine } from '../components/Charts.jsx';
import { api } from '../lib/api.js';

export default function Dashboard() {
  const [vendors, setVendors] = useState([]);
  const [trend, setTrend] = useState([]);
  const [spend, setSpend] = useState([]);
  const [risk, setRisk] = useState([]);
  const [contracts, setContracts] = useState({ statusBreakdown: [], expiringSoon: { count: 0, total_value: 0 } });
  const [forecast, setForecast] = useState({ historical: [], forecast: [], trend: 'stable', trendRate: 0 });
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    Promise.all([
      api.getVendors(),
      api.getSpendTrend(),
      api.getSpendAnalytics(),
      api.getRiskDistribution(),
      api.getContractStatus(),
      api.getForecast(),
      api.getNotifications(),
    ]).then(([vendors, trend, spend, risk, contracts, forecast, notifications]) => {
      setVendors(vendors);
      setTrend(trend.data.map(d => ({ ...d, period: new Date(d.period).toLocaleDateString('en-US', { month: 'short' }) })));
      setSpend(spend.data.slice(0, 6));
      setRisk(risk.data);
      setContracts(contracts);
      setForecast(forecast);
      setNotifications(notifications.slice(0, 5));
    }).catch(console.error);
  }, []);

  const totals = useMemo(() => {
    const activeVendors = vendors.filter(v => v.status === 'active').length;
    const criticalRisk = risk.find(r => r.risk_level === 'critical')?.vendor_count || 0;
    const totalSpend = spend.reduce((sum, item) => sum + Number(item.total_spend || 0), 0);
    return { activeVendors, criticalRisk, totalSpend };
  }, [vendors, risk, spend]);

  return (
    <div className="page-grid">
      <motion.section className="hero glass" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div>
          <p className="eyebrow">Command Center</p>
          <h2>Procurement visibility without spreadsheet chaos.</h2>
          <p className="muted">Track spend, risk, contracts, and vendor performance in one polished operating surface.</p>
        </div>
        <div className="hero-orb" />
      </motion.section>

      <section className="stats-grid">
        <StatCard label="Active Vendors" value={totals.activeVendors} delta="+6.4% QoQ" />
        <StatCard label="Tracked Spend" value={`$${Math.round(totals.totalSpend).toLocaleString()}`} delta="12-month rolling" tone="green" />
        <StatCard label="Contracts Expiring Soon" value={contracts.expiringSoon?.count || 0} delta="next 90 days" tone="amber" />
        <StatCard label="Critical Risk Vendors" value={criticalRisk} delta="needs action" tone="pink" />
      </section>

      <section className="panel glass span-2">
        <div className="panel-head"><h3>Spend Trend</h3><span className="badge">Rolling 12 months</span></div>
        <SpendTrendChart data={trend} />
      </section>

      <section className="panel glass">
        <div className="panel-head"><h3>Risk Distribution</h3><span className="badge">Latest assessments</span></div>
        <RiskPie data={risk} />
      </section>

      <section className="panel glass span-2">
        <div className="panel-head"><h3>Vendor Spend Concentration</h3><span className="badge">Top suppliers</span></div>
        <SpendBar data={spend} />
      </section>

      <section className="panel glass">
        <div className="panel-head"><h3>Notifications</h3><span className="badge alert">Live queue</span></div>
        <div className="feed">
          {notifications.map(item => (
            <article key={item.id} className="feed-item">
              <strong>{item.title}</strong>
              <p>{item.message}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel glass span-3">
        <div className="panel-head"><h3>Spend Forecast</h3><span className="badge success">Trend: {forecast.trend}</span></div>
        <ForecastLine historical={forecast.historical || []} forecast={forecast.forecast || []} />
      </section>
    </div>
  );
}
