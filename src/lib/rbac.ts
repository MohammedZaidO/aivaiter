import crypto from 'node:crypto';
import { query } from './pg';
import { ensureInitialized } from './seed';

export type StaffRole = 'manager' | 'host' | 'kitchen' | 'staff';

export interface AuthActor {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
}

export type AuthResult =
  | { ok: true; actor: AuthActor }
  | { ok: false; status: number; error: string };

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function extractToken(req: Request): string {
  const headerToken = (req.headers.get('x-admin-token') || req.headers.get('x-staff-token') || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  return headerToken || bearerToken;
}

export async function authenticateStaff(req: Request): Promise<AuthResult> {
  const provided = extractToken(req);
  if (!provided) {
    return { ok: false, status: 401, error: 'Staff authentication required.' };
  }

  // Check env-configured admin token first (timing-safe)
  const envAdmin = (process.env.AIVAITER_ADMIN_TOKEN || '').trim();
  if (envAdmin) {
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(envAdmin, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return {
        ok: true,
        actor: {
          id: 'env-manager',
          email: 'manager@aivaiter.demo',
          name: 'Operations Manager',
          role: 'manager',
        },
      };
    }
  }

  // Ensure schema and seeded staff_users exist on fresh databases before querying
  await ensureInitialized();

  // Check PostgreSQL staff_users by SHA-256 token hash
  const tokenHash = hashToken(provided);
  const res = await query<{
    id: number;
    email: string;
    name: string;
    role: StaffRole;
    active: boolean;
  }>(
    `SELECT id, email, name, role, active FROM staff_users WHERE token_hash = $1 LIMIT 1`,
    [tokenHash],
  );

  const user = res.rows[0];
  if (!user || !user.active) {
    return { ok: false, status: 403, error: 'Invalid or inactive staff credentials.' };
  }

  return {
    ok: true,
    actor: {
      id: `staff-${user.id}`,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  };
}

export async function requireRole(
  req: Request,
  allowedRoles: StaffRole[],
): Promise<AuthResult> {
  const auth = await authenticateStaff(req);
  if (!auth.ok) return auth;
  if (!allowedRoles.includes(auth.actor.role)) {
    return {
      ok: false,
      status: 403,
      error: `Role '${auth.actor.role}' is not authorized. Required: ${allowedRoles.join(', ')}.`,
    };
  }
  return auth;
}
