import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { commentSchema, cursorSchema, parseBody } from '@/lib/validate.js';
import { ok, created, badRequest, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { createAuditLog } from '@/lib/audit.js';

export async function GET(req) {
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const { searchParams } = new URL(req.url);
  const problemId = searchParams.get('problemId') || null;
  const solutionId = searchParams.get('solutionId') || null;

  if (!problemId && !solutionId) return badRequest('problemId or solutionId required');

  const raw = { cursor: searchParams.get('cursor') || undefined, limit: searchParams.get('limit') || 20 };
  const { data: pagination, errors: pErr } = parseBody(cursorSchema, raw);
  if (pErr) return badRequest('Invalid pagination', pErr);

  const where = {
    deletedAt: null,
    parentId: null,
    ...(problemId ? { problemId } : {}),
    ...(solutionId ? { solutionId } : {}),
  };

  if (pagination.cursor) {
    const cur = await prisma.comment.findUnique({ where: { id: pagination.cursor }, select: { createdAt: true } });
    if (cur) where.createdAt = { lt: cur.createdAt };
  }

  const comments = await prisma.comment.findMany({
    where,
    orderBy: { createdAt: 'asc' },
    take: pagination.limit + 1,
    select: {
      id: true, body: true, createdAt: true, updatedAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      _count: { select: { replies: true, votes: true } },
    },
  });

  const hasNext = comments.length > pagination.limit;
  const items = hasNext ? comments.slice(0, pagination.limit) : comments;
  const nextCursor = hasNext ? items[items.length - 1].id : null;

  return ok({ items, nextCursor, hasNext });
}

export async function POST(req) {
  return withAuth(req, async (req, user) => {
    const ip = getClientIp(req);
    const { success, reset } = await checkRateLimit(writeRatelimit, user.sub);
    if (!success) return tooManyRequests(reset);

    let body;
    try {
      body = await req.json();
    } catch {
      return badRequest('Invalid JSON');
    }

    const { problemId, solutionId, ...rest } = body;
    if (!problemId && !solutionId) return badRequest('problemId or solutionId required');

    const { data, errors } = parseBody(commentSchema, rest);
    if (errors) return badRequest('Validation failed', errors);

    if (problemId) {
      const p = await prisma.problem.findFirst({ where: { id: problemId, deletedAt: null }, select: { id: true } });
      if (!p) return notFound('Problem not found');
    }
    if (solutionId) {
      const s = await prisma.solution.findFirst({ where: { id: solutionId, deletedAt: null }, select: { id: true } });
      if (!s) return notFound('Solution not found');
    }

    if (data.parentId) {
      const parent = await prisma.comment.findFirst({ where: { id: data.parentId, deletedAt: null }, select: { id: true } });
      if (!parent) return notFound('Parent comment not found');
    }

    const comment = await prisma.comment.create({
      data: {
        id: uuidv4(),
        body: data.body,
        authorId: user.sub,
        problemId: problemId || null,
        solutionId: solutionId || null,
        parentId: data.parentId || null,
      },
      select: {
        id: true, body: true, createdAt: true, parentId: true,
        author: { select: { id: true, username: true, displayName: true } },
      },
    });

    await createAuditLog({ userId: user.sub, action: 'CREATE', entity: 'Comment', entityId: comment.id, meta: { problemId, solutionId }, ip });

    return created(comment);
  });
}
