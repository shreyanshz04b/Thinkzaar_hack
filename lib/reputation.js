import prisma from './prisma.js';
import { v4 as uuidv4 } from 'uuid';

const DELTAS = {
  solution_upvote: 10,
  solution_downvote: -2,
  solution_accepted: 100,
  comment_upvote: 2,
  problem_created: 5,
  solution_submitted: 5,
};

export async function addReputation({ userId, reason, refId }) {
  const delta = DELTAS[reason];
  if (delta === undefined) return;

  await prisma.$transaction([
    prisma.reputationLog.create({
      data: {
        id: uuidv4(),
        userId,
        delta,
        reason,
        refId: refId || null,
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { reputationScore: { increment: delta } },
    }),
  ]);
}
