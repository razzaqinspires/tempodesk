import pg from 'pg';
import { env } from './config.js';
const { Pool } = pg;
export const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000, ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined });
pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error.message));
