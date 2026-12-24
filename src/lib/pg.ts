import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

const DEFAULT_DATABASE_URL =
  'postgresql://aivaiter:aivaiter_dev_pg@127.0.0.1:5433/aivaiter';

declare global {
  var __aivaiterPgPool: Pool | undefined;
}

export function getDatabaseUrl(): string {
  return process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
}

export function getPool(): Pool {
  if (!globalThis.__aivaiterPgPool) {
    globalThis.__aivaiterPgPool = new Pool({
      connectionString: getDatabaseUrl(),
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalThis.__aivaiterPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  isolation: 'READ COMMITTED' | 'SERIALIZABLE' = 'READ COMMITTED',
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query(`BEGIN ISOLATION LEVEL ${isolation}`);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (globalThis.__aivaiterPgPool) {
    await globalThis.__aivaiterPgPool.end();
    globalThis.__aivaiterPgPool = undefined;
  }
}
