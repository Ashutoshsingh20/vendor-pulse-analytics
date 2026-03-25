import { motion } from 'framer-motion';

export default function StatCard({ label, value, delta, tone = 'cyan' }) {
  return (
    <motion.div className={`stat-card glass tone-${tone}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <p className="muted small">{label}</p>
      <h3>{value}</h3>
      <p className="delta">{delta}</p>
    </motion.div>
  );
}
