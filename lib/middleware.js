import { verifyAccessToken, getAccessTokenFromRequest } from './auth.js';
import { unauthorized, forbidden, tooManyRequests } from './response.js';
import { checkRateLimit, apiRatelimit } from './ratelimit.js';

export function getClientIp(req) {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

export async function withAuth(req, handler, allowedRoles = []) {
  const token = getAccessTokenFromRequest(req);
  if (!token) return unauthorized();

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    return unauthorized('Token invalid or expired');
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
    return forbidden();
  }

  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, `${decoded.sub}:${ip}`);
  if (!success) return tooManyRequests(reset);

  return handler(req, decoded);
}

export async function withRateLimit(req, limiter, handler) {
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(limiter, ip);
  if (!success) return tooManyRequests(reset);
  return handler(req);
}
