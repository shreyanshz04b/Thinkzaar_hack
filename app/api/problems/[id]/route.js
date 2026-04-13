import prisma from '@/lib/prisma.js';
import { problemSchema, parseBody } from '@/lib/validate.js';
import { ok, badRequest, forbidden, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { createAuditLog } from '@/lib/audit.js';

export async function GET(req, { params }) {
  const { id } = await params;
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const problem = await prisma.problem.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, title: true, slug: true, description: true, tags: true, status: true,
      viewCount: true, createdAt: true, updatedAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true, reputationScore: true } },
      _count: { select: { solutions: true, comments: true, votes: true } },
    },
  });

  if (!problem) return notFound('Problem not found');

  await prisma.problem.update({ where: { id }, data: { viewCount: { increment: 1 } } });

  return ok(problem);
}

export async function PATCH(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);
    const { success, reset } = await checkRateLimit(writeRatelimit, user.sub);
    if (!success) return tooManyRequests(reset);

    const existing = await prisma.problem.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true },
    });
    if (!existing) return notFound('Problem not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    let body;
    try {
      body = await req.json();
    } catch {
      return badRequest('Invalid JSON');
    }

    const partial = problemSchema.partial();
    const { data, errors } = parseBody(partial, body);
    if (errors) return badRequest('Validation failed', errors);

    const updated = await prisma.problem.update({
      where: { id },
      data: { ...data, updatedAt: new Date() },
      select: { id: true, title: true, slug: true, status: true, updatedAt: true },
    });

    await createAuditLog({ userId: user.sub, action: 'UPDATE', entity: 'Problem', entityId: id, meta: data, ip });

    return ok(updated);
  });
}

export async function DELETE(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);

    const existing = await prisma.problem.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true },
    });
    if (!existing) return notFound('Problem not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    await prisma.problem.update({ where: { id }, data: { deletedAt: new Date() } });
    await createAuditLog({ userId: user.sub, action: 'DELETE', entity: 'Problem', entityId: id, ip });

    return ok({ message: 'Problem deleted' });
  }, ['USER', 'SOLVER', 'ORG', 'ADMIN']);
}
