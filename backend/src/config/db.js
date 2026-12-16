import pg from 'pg';

const { Pool } = pg;

let pool = null;

/**
 * Checks whether a PostgreSQL connection string is provided via environment variables.
 * Never falls back to hardcoded credentials.
 * @returns {boolean}
 */
export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '');
}

/**
 * Returns a lazy-initialized PostgreSQL connection pool reading strictly from process.env.DATABASE_URL.
 * Returns null when DATABASE_URL is not configured so the demo service can run in fallback mode.
 * @returns {pg.Pool | null}
 */
export function getPool() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!pool) {
    const useSsl = process.env.DATABASE_SSL === 'true';
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });

    pool.on('error', (err) => {
      console.error('[db] Unexpected PostgreSQL pool error:', err.message);
    });
  }

  return pool;
}

/**
 * Executes a parameterized SQL query against the configured PostgreSQL pool.
 * @param {string} text
 * @param {unknown[]} [params]
 * @returns {Promise<pg.QueryResult>}
 */
export async function query(text, params = []) {
  const activePool = getPool();
  if (!activePool) {
    throw new Error('DATABASE_URL environment variable is not configured');
  }
  return activePool.query(text, params);
}

/**
 * Performs a lightweight connectivity check for the /healthz endpoint.
 * @returns {Promise<{ configured: boolean, status: string, error?: string }>}
 */
export async function checkDatabaseHealth() {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      status: 'fallback-in-memory'
    };
  }

  try {
    await query('SELECT 1');
    return {
      configured: true,
      status: 'connected'
    };
  } catch (err) {
    return {
      configured: true,
      status: 'degraded',
      error: err.message
    };
  }
}

/**
 * Gracefully closes the PostgreSQL connection pool during shutdown.
 * @returns {Promise<void>}
 */
export async function closePool() {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
  }
}
