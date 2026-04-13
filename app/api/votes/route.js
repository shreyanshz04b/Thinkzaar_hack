import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import prisma from '@/lib/prisma.js';
import { parseBody } from '@/lib/validate.js';
import { ok, badRequest, conflict, notFound, tooManyRequests } from '@/lib/response.js';
import { withAuth, getClientIp } from '@/lib/middleware.js';
import { writeRatelimit, checkRateLimit } from '@/lib/ratelimit.js';
import { addReputation } from '@/lib/reputation.js';
import { createAuditLog } from '@/lib/audit.js';

const voteSchema = z.object({
  type: z.enum(['UPVOTE', 'DOWNVOTE']),
  problemId: z.string().uuid().optional(),
  solutionId: z.string().uuid().optional(),
  commentId: z.string().uuid().optional(),
}).refine(
  (v) => [v.problemId, v.solutionId, v.commentId].filter(Boolean).length === 1,
  { message: 'Exactly one of problemId, solutionId, commentId required' }
);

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

    const { data, errors } = parseBody(voteSchema, body);
    if (errors) return badRequest('Validation failed', errors);

    const uniqueWhere = { userId: user.sub };
    let targetUserId = null;
    let reputationReason = null;

    if (data.problemId) {
      uniqueWhere.problemId = data.problemId;
      const p = await prisma.problem.findFirst({ where: { id: data.problemId, deletedAt: null }, select: { authorId: true } });
      if (!p) return notFound('Problem not found');
      targetUserId = p.authorId;
    } else if (data.solutionId) {
      uniqueWhere.solutionId = data.solutionId;
      const s = await prisma.solution.findFirst({ where: { id: data.solutionId, deletedAt: null }, select: { authorId: true } });
      if (!s) return notFound('Solution not found');
      targetUserId = s.authorId;
      reputationReason = data.type === 'UPVOTE' ? 'solution_upvote' : 'solution_downvote';
    } else if (data.commentId) {
      uniqueWhere.commentId = data.commentId;
      const c = await prisma.comment.findFirst({ where: { id: data.commentId, deletedAt: null }, select: { authorId: true } });
      if (!c) return notFound('Comment not found');
      targetUserId = c.authorId;
      reputationReason = data.type === 'UPVOTE' ? 'comment_upvote' : null;
    }

    const existing = await prisma.vote.findFirst({ where: uniqueWhere });

    if (existing) {
      if (existing.type === data.type) {
        await prisma.vote.delete({ where: { id: existing.id } });
        return ok({ message: 'Vote removed', action: 'removed' });
      }
      const updated = await prisma.vote.update({ where: { id: existing.id }, data: { type: data.type } });
      return ok({ vote: updated, action: 'changed' });
    }

    const vote = await prisma.vote.create({
      data: { id: uuidv4(), userId: user.sub, type: data.type, ...data },
    });

    if (reputationReason && targetUserId && targetUserId !== user.sub) {
      await addReputation({ userId: targetUserId, reason: reputationReason, refId: data.solutionId || data.commentId });
    }

    await createAuditLog({ userId: user.sub, action: 'VOTE', entity: 'Vote', entityId: vote.id, meta: data, ip });

    return ok({ vote, action: 'created' });
  });
}
