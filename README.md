# Vendor Pulse Analytics

Vendor Pulse Analytics is a full-stack procurement intelligence platform for tracking vendor performance, contract renewals, spend concentration, and multi-factor risk scoring.

## Stack
- React + Vite + Recharts + Framer Motion frontend
- Node.js + Express backend
- PostgreSQL schema, migrations, and seed scripts
- Risk scoring engine and contract monitoring jobs

## Features
- Vendor directory with live risk and contract rollups
- Spend analytics and forecasting APIs
- Contract expiry notification engine
- Weighted risk assessment service
- Premium dashboard UI with animated panels and custom data visualization

## Getting Started
```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

Backend: `http://localhost:5000`
Frontend: `http://localhost:5173`

## Demo credentials
- `admin@vendorpulse.com`
- `demo1234`
