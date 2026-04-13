const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');
const { v4: uuidv4 } = require('uuid');

const prisma = new PrismaClient();

async function hashPassword(plain) {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.reputationLog.deleteMany(),
    prisma.vote.deleteMany(),
    prisma.comment.deleteMany(),
    prisma.solutionEdit.deleteMany(),
    prisma.solution.deleteMany(),
    prisma.problem.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const adminHash = await hashPassword('Admin@Thinkzaar1!');
  const userHash = await hashPassword('Solver@Thinkzaar1!');
  const orgHash = await hashPassword('Org@Thinkzaar1!');

  const admin = await prisma.user.create({
    data: {
      id: uuidv4(),
      email: 'admin@thinkzaar.io',
      username: 'admin',
      passwordHash: adminHash,
      role: 'ADMIN',
      displayName: 'Platform Admin',
      emailVerified: true,
      reputationScore: 1000,
    },
  });

  const solver = await prisma.user.create({
    data: {
      id: uuidv4(),
      email: 'solver@thinkzaar.io',
      username: 'alice_solver',
      passwordHash: userHash,
      role: 'SOLVER',
      displayName: 'Alice Chen',
      bio: 'Full-stack engineer. Problem solver at heart.',
      emailVerified: true,
      reputationScore: 420,
    },
  });

  const org = await prisma.user.create({
    data: {
      id: uuidv4(),
      email: 'org@thinkzaar.io',
      username: 'acme_corp',
      passwordHash: orgHash,
      role: 'ORG',
      displayName: 'ACME Corp',
      bio: 'We solve hard problems.',
      emailVerified: true,
      reputationScore: 750,
    },
  });

  const regularUser = await prisma.user.create({
    data: {
      id: uuidv4(),
      email: 'user@thinkzaar.io',
      username: 'bob_user',
      passwordHash: userHash,
      role: 'USER',
      displayName: 'Bob Martinez',
      emailVerified: true,
      reputationScore: 50,
    },
  });

  const problemTitle1 = 'How to reduce urban food waste by 40% in 12 months';
  const problem1 = await prisma.problem.create({
    data: {
      id: uuidv4(),
      title: problemTitle1,
      slug: slugify(problemTitle1),
      description:
        'Urban areas waste nearly 30-40% of food before it reaches consumers. We need scalable, tech-enabled solutions that can be deployed across mid-size cities within one year with measurable impact on waste reduction metrics.',
      tags: ['sustainability', 'food-tech', 'urban-planning', 'logistics'],
      status: 'OPEN',
      authorId: org.id,
    },
  });

  const problemTitle2 = 'Open-source tool for real-time collaborative whiteboarding';
  const problem2 = await prisma.problem.create({
    data: {
      id: uuidv4(),
      title: problemTitle2,
      slug: slugify(problemTitle2),
      description:
        'Existing whiteboarding tools are proprietary and expensive. We need a self-hostable, open-source alternative with real-time collaboration, infinite canvas, and shape recognition.',
      tags: ['open-source', 'collaboration', 'productivity', 'webrtc'],
      status: 'OPEN',
      authorId: admin.id,
    },
  });

  const problemTitle3 = 'Improving mental health check-in tools for remote teams';
  const problem3 = await prisma.problem.create({
    data: {
      id: uuidv4(),
      title: problemTitle3,
      slug: slugify(problemTitle3),
      description:
        'Remote teams struggle with asynchronous wellness check-ins. Current tools feel intrusive or gamified in unhelpful ways. Need privacy-preserving, low-friction alternatives.',
      tags: ['mental-health', 'remote-work', 'hr-tech', 'privacy'],
      status: 'OPEN',
      authorId: org.id,
    },
  });

  const solution1 = await prisma.solution.create({
    data: {
      id: uuidv4(),
      problemId: problem1.id,
      authorId: solver.id,
      title: 'AI-Powered Dynamic Routing for Food Surplus Redistribution',
      body: `## Approach\n\nDeploy a lightweight mobile-first platform connecting restaurants, grocers, and NGOs via AI-optimized pickup routing.\n\n## Key Components\n\n1. **Surplus prediction model** — trained on POS history, weather, and events\n2. **Driver dispatch API** — integrates with existing gig platforms\n3. **Impact dashboard** — real-time kg diverted, CO2 saved\n\n## Timeline\n\n- Month 1-2: Pilot in 3 districts\n- Month 3-6: Scale to city-wide with open API\n- Month 7-12: Cross-city rollout with federation model`,
      version: 1,
      status: 'SUBMITTED',
    },
  });

  const solution1v2 = await prisma.solution.create({
    data: {
      id: uuidv4(),
      problemId: problem1.id,
      authorId: solver.id,
      title: 'AI-Powered Dynamic Routing for Food Surplus Redistribution (v2)',
      body: `## Approach (Revised)\n\nAdded community fridge network layer to the original proposal.\n\n## New Component: Community Fridge Grid\n\n- IoT-enabled fridges placed at transit hubs\n- Real-time availability via public API\n- Zero-friction drop-off for individuals\n\n## Updated Timeline\n\n- Month 1-3: Pilot with fridge grid integration\n- Month 4-8: Scale routing + fridge network\n- Month 9-12: Full city coverage`,
      version: 2,
      status: 'SUBMITTED',
      parentId: solution1.id,
    },
  });

  await prisma.solutionEdit.create({
    data: {
      id: uuidv4(),
      solutionId: solution1v2.id,
      editorId: solver.id,
      prevTitle: solution1.title,
      prevBody: solution1.body,
    },
  });

  const solution2 = await prisma.solution.create({
    data: {
      id: uuidv4(),
      problemId: problem2.id,
      authorId: regularUser.id,
      title: 'Excalidraw-based Self-Hosted Whiteboard with Yjs Sync',
      body: `## Solution\n\nFork Excalidraw and add:\n- **Yjs CRDT** for conflict-free real-time sync\n- **Self-hosted deployment** via single Docker image (optional)\n- **Shape recognition** via TensorFlow.js on-device\n\n## Stack\n\n- Frontend: React + Excalidraw SDK\n- Sync: Yjs + WebSocket server (y-websocket)\n- Storage: MinIO or S3-compatible`,
      version: 1,
      status: 'SUBMITTED',
    },
  });

  const comment1 = await prisma.comment.create({
    data: {
      id: uuidv4(),
      body: 'This is a very real problem. Excited to see what solutions come up.',
      authorId: regularUser.id,
      problemId: problem1.id,
    },
  });

  await prisma.comment.create({
    data: {
      id: uuidv4(),
      body: 'Agreed — the fridge grid idea in v2 is particularly promising for dense neighborhoods.',
      authorId: solver.id,
      problemId: problem1.id,
      parentId: comment1.id,
    },
  });

  await prisma.comment.create({
    data: {
      id: uuidv4(),
      body: 'The Yjs approach is solid. Have you benchmarked latency with 50+ concurrent users?',
      authorId: solver.id,
      solutionId: solution2.id,
    },
  });

  await prisma.vote.create({
    data: {
      id: uuidv4(),
      userId: regularUser.id,
      type: 'UPVOTE',
      solutionId: solution1.id,
    },
  });

  await prisma.vote.create({
    data: {
      id: uuidv4(),
      userId: admin.id,
      type: 'UPVOTE',
      solutionId: solution1.id,
    },
  });

  await prisma.vote.create({
    data: {
      id: uuidv4(),
      userId: org.id,
      type: 'UPVOTE',
      problemId: problem2.id,
    },
  });

  await prisma.reputationLog.createMany({
    data: [
      {
        id: uuidv4(),
        userId: solver.id,
        delta: 50,
        reason: 'solution_upvote',
        refId: solution1.id,
      },
      {
        id: uuidv4(),
        userId: solver.id,
        delta: 50,
        reason: 'solution_upvote',
        refId: solution1.id,
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        id: uuidv4(),
        userId: org.id,
        action: 'CREATE',
        entity: 'Problem',
        entityId: problem1.id,
        meta: { title: problem1.title },
        ip: '127.0.0.1',
      },
      {
        id: uuidv4(),
        userId: solver.id,
        action: 'CREATE',
        entity: 'Solution',
        entityId: solution1.id,
        meta: { problemId: problem1.id },
        ip: '127.0.0.1',
      },
      {
        id: uuidv4(),
        userId: solver.id,
        action: 'UPDATE',
        entity: 'Solution',
        entityId: solution1v2.id,
        meta: { version: 2 },
        ip: '127.0.0.1',
      },
    ],
  });

  console.log('✅ Seed complete');
  console.log(`   Admin:   admin@thinkzaar.io / Admin@Thinkzaar1!`);
  console.log(`   Solver:  solver@thinkzaar.io / Solver@Thinkzaar1!`);
  console.log(`   Org:     org@thinkzaar.io / Org@Thinkzaar1!`);
  console.log(`   User:    user@thinkzaar.io / Solver@Thinkzaar1!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
