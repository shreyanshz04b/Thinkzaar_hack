import { v4 as uuidv4 } from 'uuid';
import prisma from '@/lib/prisma.js';
import { problemSchema, cursorSchema, parseBody } from '@/lib/validate.js';
import { ok, created, badRequest, tooManyRequests } from '@/lib/response.js';
import { withAuth, withRateLimit, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit, apiRatelimit } from '@/lib/ratelimit.js';
import { uniqueSlug } from '@/lib/slug.js';
import { createAuditLog } from '@/lib/audit.js';
import { addReputation } from '@/lib/reputation.js';

export async function GET(req) {
  const ip = getClientIp(req);
  const { success, reset } = await checkRateLimit(apiRatelimit, ip);
  if (!success) return tooManyRequests(reset);

  const { searchParams } = new URL(req.url);
  const raw = {
    cursor: searchParams.get('cursor') || undefined,
    limit: searchParams.get('limit') || 20,
  };
  const { data: pagination, errors: pErr } = parseBody(cursorSchema, raw);
  if (pErr) return badRequest('Invalid pagination', pErr);

  const status = searchParams.get('status') || 'OPEN';
  const tag = searchParams.get('tag') || null;
  const search = searchParams.get('q') || null;

  const validStatuses = ['DRAFT', 'OPEN', 'IN_REVIEW', 'CLOSED', 'ARCHIVED'];
  const safeStatus = validStatuses.includes(status) ? status : 'OPEN';

  const where = {
    deletedAt: null,
    status: safeStatus,
    ...(tag ? { tags: { has: tag } } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(pagination.cursor ? { createdAt: { lt: await getCursorDate(pagination.cursor) } } : {}),
  };

  const problems = await prisma.problem.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: pagination.limit + 1,
    select: {
      id: true,
      title: true,
      slug: true,
      tags: true,
      status: true,
      viewCount: true,
      createdAt: true,
      author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      _count: { select: { solutions: true, comments: true, votes: true } },
    },
  });

  const hasNext = problems.length > pagination.limit;
  const items = hasNext ? problems.slice(0, pagination.limit) : problems;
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

    const { data, errors } = parseBody(problemSchema, body);
    if (errors) return badRequest('Validation failed', errors);

    const problem = await prisma.problem.create({
      data: {
        id: uuidv4(),
        title: data.title,
        slug: uniqueSlug(data.title),
        description: data.description,
        tags: data.tags,
        status: data.status,
        authorId: user.sub,
      },
      select: {
        id: true, title: true, slug: true, tags: true, status: true, createdAt: true,
        author: { select: { id: true, username: true, displayName: true } },
      },
    });

    await Promise.all([
      createAuditLog({ userId: user.sub, action: 'CREATE', entity: 'Problem', entityId: problem.id, meta: { title: problem.title }, ip }),
      addReputation({ userId: user.sub, reason: 'problem_created', refId: problem.id }),
    ]);

    return created(problem);
  });
}

async function getCursorDate(cursorId) {
  const record = await prisma.problem.findUnique({ where: { id: cursorId }, select: { createdAt: true } });
  return record?.createdAt || new Date();
}
