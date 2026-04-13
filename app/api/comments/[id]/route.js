import prisma from '@/lib/prisma.js';
import { commentSchema, cursorSchema, parseBody } from '@/lib/validate.js';
import { ok, badRequest, forbidden, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { createAuditLog } from '@/lib/audit.js';

export async function GET(req, { params }) {
  const { id } = await params;
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const { searchParams } = new URL(req.url);
  const raw = { cursor: searchParams.get('cursor') || undefined, limit: searchParams.get('limit') || 20 };
  const { data: pagination, errors: pErr } = parseBody(cursorSchema, raw);
  if (pErr) return badRequest('Invalid pagination', pErr);

  const comment = await prisma.comment.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, body: true, createdAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      _count: { select: { replies: true, votes: true } },
    },
  });
  if (!comment) return notFound('Comment not found');

  const replyWhere = { parentId: id, deletedAt: null };
  if (pagination.cursor) {
    const cur = await prisma.comment.findUnique({ where: { id: pagination.cursor }, select: { createdAt: true } });
    if (cur) replyWhere.createdAt = { gt: cur.createdAt };
  }

  const replies = await prisma.comment.findMany({
    where: replyWhere,
    orderBy: { createdAt: 'asc' },
    take: pagination.limit + 1,
    select: {
      id: true, body: true, createdAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      _count: { select: { replies: true, votes: true } },
    },
  });

  const hasNext = replies.length > pagination.limit;
  const items = hasNext ? replies.slice(0, pagination.limit) : replies;
  const nextCursor = hasNext ? items[items.length - 1].id : null;

  return ok({ comment, replies: { items, nextCursor, hasNext } });
}

export async function PATCH(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);
    const { success, reset } = await checkRateLimit(writeRatelimit, user.sub);
    if (!success) return tooManyRequests(reset);

    const existing = await prisma.comment.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true },
    });
    if (!existing) return notFound('Comment not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    let body;
    try {
      body = await req.json();
    } catch {
      return badRequest('Invalid JSON');
    }

    const partial = commentSchema.partial();
    const { data, errors } = parseBody(partial, body);
    if (errors) return badRequest('Validation failed', errors);

    const updated = await prisma.comment.update({
      where: { id },
      data: { body: data.body, updatedAt: new Date() },
      select: { id: true, body: true, updatedAt: true },
    });

    await createAuditLog({ userId: user.sub, action: 'UPDATE', entity: 'Comment', entityId: id, ip });

    return ok(updated);
  });
}

export async function DELETE(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);

    const existing = await prisma.comment.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true },
    });
    if (!existing) return notFound('Comment not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    await prisma.comment.update({ where: { id }, data: { deletedAt: new Date() } });
    await createAuditLog({ userId: user.sub, action: 'DELETE', entity: 'Comment', entityId: id, ip });

    return ok({ message: 'Comment deleted' });
  });
}
