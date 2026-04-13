import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { solutionSchema, parseBody } from '@/lib/validate.js';
import { ok, badRequest, forbidden, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { createAuditLog } from '@/lib/audit.js';

export async function GET(req, { params }) {
  const { id } = await params;
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const solution = await prisma.solution.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true, title: true, body: true, version: true, status: true, createdAt: true, updatedAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true, reputationScore: true } },
      problem: { select: { id: true, title: true, slug: true } },
      versions: {
        where: { deletedAt: null },
        orderBy: { version: 'desc' },
        select: { id: true, version: true, title: true, createdAt: true },
      },
      editHistory: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, prevTitle: true, createdAt: true },
      },
      _count: { select: { votes: true, comments: true } },
    },
  });

  if (!solution) return notFound('Solution not found');
  return ok(solution);
}

export async function PATCH(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);
    const { success, reset } = await checkRateLimit(writeRatelimit, user.sub);
    if (!success) return tooManyRequests(reset);

    const existing = await prisma.solution.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true, title: true, body: true, version: true, problemId: true },
    });
    if (!existing) return notFound('Solution not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    let body;
    try {
      body = await req.json();
    } catch {
      return badRequest('Invalid JSON');
    }

    const partial = solutionSchema.partial();
    const { data, errors } = parseBody(partial, body);
    if (errors) return badRequest('Validation failed', errors);

    await prisma.solutionEdit.create({
      data: {
        id: uuidv4(),
        solutionId: existing.id,
        editorId: user.sub,
        prevTitle: existing.title,
        prevBody: existing.body,
      },
    });

    const newVersion = await prisma.solution.create({
      data: {
        id: uuidv4(),
        problemId: existing.problemId,
        authorId: existing.authorId,
        title: data.title ?? existing.title,
        body: data.body ?? existing.body,
        status: data.status ?? 'SUBMITTED',
        version: existing.version + 1,
        parentId: existing.id,
      },
      select: { id: true, title: true, version: true, status: true, createdAt: true },
    });

    await createAuditLog({ userId: user.sub, action: 'UPDATE', entity: 'Solution', entityId: newVersion.id, meta: { parentId: existing.id, version: newVersion.version }, ip });

    return ok(newVersion);
  });
}

export async function DELETE(req, { params }) {
  return withAuth(req, async (req, user) => {
    const { id } = await params;
    const ip = getClientIp(req);

    const existing = await prisma.solution.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, authorId: true },
    });
    if (!existing) return notFound('Solution not found');
    if (existing.authorId !== user.sub && user.role !== 'ADMIN') return forbidden();

    await prisma.solution.update({ where: { id }, data: { deletedAt: new Date() } });
    await createAuditLog({ userId: user.sub, action: 'DELETE', entity: 'Solution', entityId: id, ip });

    return ok({ message: 'Solution deleted' });
  });
}
