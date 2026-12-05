import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
const version = '001_initial';
const migrationPath = fileURLToPath(new URL('../migrations/001_initial.sql', import.meta.url));
const client = await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock(hashtext('tempodesk:migrations'))");
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const applied = await client.query('SELECT version FROM schema_migrations WHERE version = $1', [version]);
  if (applied.rowCount) console.log(`Migration ${version} already applied; skipping.`);
  else {
    const sql = await readFile(migrationPath, 'utf8');
    await client.query('BEGIN'); await client.query(sql);
    await client.query('INSERT INTO schema_migrations(version) VALUES($1)', [version]);
    await client.query('COMMIT'); console.log(`Migration ${version} applied successfully.`);
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => undefined);
  console.error('Database migration failed:', error); process.exitCode = 1;
} finally {
  await client.query("SELECT pg_advisory_unlock(hashtext('tempodesk:migrations'))").catch(() => undefined);
  client.release(); await pool.end();
}
