import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { solutionSchema, cursorSchema, parseBody } from '@/lib/validate.js';
import { ok, created, badRequest, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { createAuditLog } from '@/lib/audit.js';
import { addReputation } from '@/lib/reputation.js';

export async function GET(req) {
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const { searchParams } = new URL(req.url);
  const problemId = searchParams.get('problemId');

  const raw = { cursor: searchParams.get('cursor') || undefined, limit: searchParams.get('limit') || 20 };
  const { data: pagination, errors: pErr } = parseBody(cursorSchema, raw);
  if (pErr) return badRequest('Invalid pagination', pErr);

  const where = {
    deletedAt: null,
    parentId: null,
    ...(problemId ? { problemId } : {}),
  };

  if (pagination.cursor) {
    const cur = await prisma.solution.findUnique({ where: { id: pagination.cursor }, select: { createdAt: true } });
    if (cur) where.createdAt = { lt: cur.createdAt };
  }

  const solutions = await prisma.solution.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: pagination.limit + 1,
    select: {
      id: true, title: true, version: true, status: true, createdAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      problem: { select: { id: true, title: true, slug: true } },
      _count: { select: { votes: true, comments: true, versions: true } },
    },
  });

  const hasNext = solutions.length > pagination.limit;
  const items = hasNext ? solutions.slice(0, pagination.limit) : solutions;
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

    const { problemId, ...rest } = body;
    if (!problemId || typeof problemId !== 'string') return badRequest('problemId required');

    const problem = await prisma.problem.findFirst({
      where: { id: problemId, deletedAt: null, status: 'OPEN' },
      select: { id: true },
    });
    if (!problem) return notFound('Problem not found or not open');

    const { data, errors } = parseBody(solutionSchema, rest);
    if (errors) return badRequest('Validation failed', errors);

    const solution = await prisma.solution.create({
      data: {
        id: uuidv4(),
        problemId,
        authorId: user.sub,
        title: data.title,
        body: data.body,
        version: 1,
        status: data.status,
      },
      select: {
        id: true, title: true, version: true, status: true, createdAt: true,
        author: { select: { id: true, username: true } },
      },
    });

    await Promise.all([
      createAuditLog({ userId: user.sub, action: 'CREATE', entity: 'Solution', entityId: solution.id, meta: { problemId }, ip }),
      addReputation({ userId: user.sub, reason: 'solution_submitted', refId: solution.id }),
    ]);

    return created(solution);
  });
}
