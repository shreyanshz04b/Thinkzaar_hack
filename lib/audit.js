import prisma from './prisma.js';
import { v4 as uuidv4 } from 'uuid';

export async function createAuditLog({ userId, action, entity, entityId, meta, ip }) {
  await prisma.auditLog.create({
    data: {
      id: uuidv4(),
      userId: userId || null,
      action,
      entity,
      entityId,
      meta: meta || null,
      ip: ip || null,
    },
  });
}
