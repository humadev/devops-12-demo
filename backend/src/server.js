import express from 'express';
import {
  checkDatabaseHealth,
  closePool,
  isDatabaseConfigured,
  query
} from './config/db.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.disable('x-powered-by');
app.use(express.json());

const FALLBACK_TICKETS = [
  {
    id: 'evt-001',
    event_name: 'DevSecOps Summit Jakarta 2026',
    venue: 'Balai Kartini Exhibition Center',
    event_date: '2026-06-18T09:00:00+07:00',
    price_idr: 350000,
    available_seats: 120
  },
  {
    id: 'evt-002',
    event_name: 'Cloud Native & Kubernetes Workshop',
    venue: 'Bandung Digital Valley Auditorium',
    event_date: '2026-07-04T10:00:00+07:00',
    price_idr: 250000,
    available_seats: 45
  },
  {
    id: 'evt-003',
    event_name: 'Container Security Hands-On Lab',
    venue: 'Surabaya Tech Hub',
    event_date: '2026-07-22T13:30:00+07:00',
    price_idr: 200000,
    available_seats: 60
  },
  {
    id: 'evt-004',
    event_name: 'Supply Chain Security & SBOM Meetup',
    venue: 'Yogyakarta Innovation Hall',
    event_date: '2026-08-12T18:30:00+07:00',
    price_idr: 150000,
    available_seats: 85
  }
];

app.get('/healthz', async (_req, res) => {
  const database = await checkDatabaseHealth();
  res.status(200).json({
    status: 'ok',
    service: 'ticket-pulse-api',
    version: '1.0.0',
    database,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/tickets', async (_req, res, next) => {
  if (!isDatabaseConfigured()) {
    return res.status(200).json({
      source: 'demo-fallback',
      count: FALLBACK_TICKETS.length,
      data: FALLBACK_TICKETS
    });
  }

  try {
    const result = await query(
      'SELECT id, event_name, venue, event_date, price_idr, available_seats FROM tickets ORDER BY event_date ASC'
    );
    return res.status(200).json({
      source: 'postgresql',
      count: result.rows.length,
      data: result.rows
    });
  } catch (err) {
    console.warn('[api] Database query failed, serving degraded fallback catalog:', err.message);
    return res.status(200).json({
      source: 'demo-fallback-degraded',
      warning: 'Database unavailable or schema not initialized; serving in-memory catalog.',
      count: FALLBACK_TICKETS.length,
      data: FALLBACK_TICKETS
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist`
  });
});

app.use((err, _req, res, _next) => {
  console.error('[api] Unhandled server error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred'
  });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[ticket-pulse-api] Listening on http://${HOST}:${PORT}`);
});

async function shutdown(signal) {
  console.log(`[ticket-pulse-api] Received ${signal}, shutting down gracefully...`);
  server.close(async (closeErr) => {
    if (closeErr) {
      console.error('[ticket-pulse-api] Error closing HTTP server:', closeErr);
      process.exitCode = 1;
    }
    try {
      await closePool();
    } catch (dbErr) {
      console.error('[ticket-pulse-api] Error closing database pool:', dbErr);
      process.exitCode = 1;
    } finally {
      process.exit();
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
