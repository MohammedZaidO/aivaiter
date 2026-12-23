import crypto from 'node:crypto';

/**
 * Route-level admin authentication for AIVaiter protected endpoints.
 * Public guest endpoints (e.g., POST /api/bookings, POST /api/chat, POST /api/escalations)
 * remain accessible without admin credentials; admin reads/mutations require a valid token.
 */
export function verifyAdminRequest(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const configured = (process.env.AIVAITER_ADMIN_TOKEN || '').trim();
  if (!configured) {
    return {
      ok: false,
      status: 503,
      error: 'Admin endpoints are disabled until AIVAITER_ADMIN_TOKEN is configured.',
    };
  }

  const headerToken = (req.headers.get('x-admin-token') || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = headerToken || bearerToken;

  if (!provided) {
    return { ok: false, status: 401, error: 'Admin authentication required.' };
  }

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 403, error: 'Invalid admin credentials.' };
  }

  return { ok: true };
}
