import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Legend, LineChart, Line
} from 'recharts';

const COLORS = ['#67e8f9', '#22c55e', '#f59e0b', '#f43f5e', '#8b5cf6'];

export function SpendTrendChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
        <XAxis dataKey="period" stroke="#94a3b8" />
        <YAxis stroke="#94a3b8" />
        <Tooltip />
        <Area type="monotone" dataKey="total_spend" stroke="#60a5fa" fill="url(#spendFill)" strokeWidth={3} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RiskPie({ data }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie data={data} dataKey="vendor_count" nameKey="risk_level" innerRadius={60} outerRadius={100} paddingAngle={3}>
          {data.map((entry, index) => <Cell key={entry.risk_level} fill={COLORS[index % COLORS.length]} />)}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function SpendBar({ data }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data}>
        <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
        <XAxis dataKey="group_name" stroke="#94a3b8" />
        <YAxis stroke="#94a3b8" />
        <Tooltip />
        <Legend />
        <Bar dataKey="total_spend" fill="#22c55e" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ForecastLine({ historical, forecast }) {
  const merged = [
    ...historical.map(x => ({ month: x.month, actual: x.actual_spend })),
    ...forecast.map(x => ({ month: x.month, predicted: x.predicted_spend }))
  ];
  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={merged}>
        <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
        <XAxis dataKey="month" stroke="#94a3b8" />
        <YAxis stroke="#94a3b8" />
        <Tooltip />
        <Legend />
        <Line type="monotone" dataKey="actual" stroke="#67e8f9" strokeWidth={3} dot={false} />
        <Line type="monotone" dataKey="predicted" stroke="#f59e0b" strokeWidth={3} dot={false} strokeDasharray="6 6" />
      </LineChart>
    </ResponsiveContainer>
  );
}
