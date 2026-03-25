import { Routes, Route } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from './components/Sidebar.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Vendors from './pages/Vendors.jsx';
import Contracts from './pages/Contracts.jsx';
import Risk from './pages/Risk.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <div className="backdrop-grid" />
      <Sidebar />
      <motion.main className="content" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/vendors" element={<Vendors />} />
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/risk" element={<Risk />} />
        </Routes>
      </motion.main>
    </div>
  );
}
