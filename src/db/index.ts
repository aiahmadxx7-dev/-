import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const TRANSIENT_IDLE_ERROR_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'ECONNREFUSED',
  '57P01',
  '57P02',
  '57P03',
  '08003',
  '08006',
]);

function isTransientIdlePoolError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err && typeof err.code === 'string' ? err.code : '';
  if (code && TRANSIENT_IDLE_ERROR_CODES.has(code)) return true;
  const msg = 'message' in err && typeof err.message === 'string' ? err.message : '';
  return (
    /connection terminated unexpectedly/i.test(msg) ||
    /terminating connection due to administrator command/i.test(msg) ||
    /client has encountered a connection error/i.test(msg) ||
    /socket hang up/i.test(msg)
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      // Cloud SQL (scale-to-zero) periodically closes idle connections; pg.Pool
      // automatically discards the dropped idle client and reconnects on next query.
      if (isTransientIdlePoolError(err)) {
        return;
      }
      console.warn(
        'SQL pool client warning:',
        err instanceof Error ? err.message : String(err)
      );
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
