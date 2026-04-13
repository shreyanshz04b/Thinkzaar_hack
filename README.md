# Thinkzaar — Crowd-Powered Innovation Marketplace

A social platform where problem creators post real-world challenges, solvers submit versioned solutions, and the community collaborates to build the best outcomes.

---

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), Tailwind CSS v4 |
| Backend | Next.js API Routes |
| ORM | Prisma 5 |
| Database | PostgreSQL (Railway) |
| Cache / Rate Limit | Upstash Redis |
| Auth | JWT (Access 15m + Refresh 7d), Argon2id |
| State | Zustand |
| Validation | Zod v4 |

---

## Phase Completion

- [x] **Phase 1** — Folder structure, Prisma schema, seed script
- [x] **Phase 2** — JWT auth (register, login, refresh, logout), Argon2id, RBAC
- [x] **Phase 3** — Problems CRUD, cursor pagination, search/filter
- [x] **Phase 4** — Solutions (versioned), edit history, votes
- [x] **Phase 5** — Comments (threaded), rate limiting
- [x] **Phase 6** — Reputation system
- [ ] Phase 7 — Redis caching layer
- [ ] Phase 8 — Deployment
- [ ] Phase 9 — Security hardening

---

## Local Setup

### 1. Clone & Install

```bash
git clone <repo>
cd thinkzaar
npm install
```

### 2. Environment Variables

```bash
cp .env.example .env.local
# Fill in all values
```

### 3. Database (pgAdmin / Railway)

**pgAdmin Setup:**
1. Open pgAdmin → Add Server
2. Host: `<RAILWAY_HOST>`, Port: `5432`
3. Database: `thinkzaar`, Username/Password from Railway dashboard
4. SSL: Required

**Migrate & Seed:**

```bash
npm run db:push      # push schema to DB (no migration file)
npm run db:seed      # seed with sample data
```

For production migrations:

```bash
npm run db:migrate   # creates migration files (recommended for prod)
```

### 4. Generate Prisma Client

```bash
npm run db:generate
```

### 5. Run Dev Server

```bash
npm run dev
```

---

## Environment Variables Reference

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string (Railway) |
| `JWT_ACCESS_SECRET` | 64-char random secret for access tokens |
| `JWT_REFRESH_SECRET` | 64-char random secret for refresh tokens |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
| `NEXT_PUBLIC_APP_URL` | Public app URL (Vercel) |

Generate secrets:
```bash
openssl rand -base64 64
```

---

## API Reference

### Auth

| Method | Endpoint | Auth |
|--------|----------|------|
| POST | `/api/auth/register` | No |
| POST | `/api/auth/login` | No |
| POST | `/api/auth/refresh` | No |
| POST | `/api/auth/logout` | No |

### Problems

| Method | Endpoint | Auth |
|--------|----------|------|
| GET | `/api/problems?status=OPEN&tag=ai&q=search&cursor=&limit=20` | No |
| POST | `/api/problems` | Yes |
| GET | `/api/problems/:id` | No |
| PATCH | `/api/problems/:id` | Owner/Admin |
| DELETE | `/api/problems/:id` | Owner/Admin |

### Solutions

| Method | Endpoint | Auth |
|--------|----------|------|
| GET | `/api/solutions?problemId=&cursor=&limit=20` | No |
| POST | `/api/solutions` | Yes |
| GET | `/api/solutions/:id` | No |
| PATCH | `/api/solutions/:id` | Owner/Admin (creates new version) |
| DELETE | `/api/solutions/:id` | Owner/Admin |

### Comments

| Method | Endpoint | Auth |
|--------|----------|------|
| GET | `/api/comments?problemId=&solutionId=` | No |
| POST | `/api/comments` | Yes |
| GET | `/api/comments/:id` (with replies) | No |
| PATCH | `/api/comments/:id` | Owner/Admin |
| DELETE | `/api/comments/:id` | Owner/Admin |

### Votes

| Method | Endpoint | Auth |
|--------|----------|------|
| POST | `/api/votes` | Yes |

---

## RBAC

| Role | Permissions |
|------|------------|
| `USER` | Create problems/solutions/comments, vote |
| `SOLVER` | Same as USER + solver badge |
| `ORG` | Same as USER + org badge |
| `ADMIN` | Full access, moderate all content |

---

## Security

- Argon2id password hashing (m=65536, t=3, p=4)
- JWT access (15m) + refresh (7d) token rotation
- Refresh token revocation on logout
- Rate limiting: Auth (10/min), Write (20/min), Read (60/min)
- All IP captured from `x-forwarded-for` (Vercel proxy-safe)
- IDOR prevention: strict ownership checks on all mutations
- Audit log on every write operation
- Soft deletes: `deletedAt` column, never hard-delete user data
- Input sanitized with Zod schemas (no raw user data in queries)
- All DB queries use indexed fields only

---

## Seed Accounts

After `npm run db:seed`:

| Role | Email | Password |
|------|-------|----------|
| ADMIN | admin@thinkzaar.io | Admin@Thinkzaar1! |
| SOLVER | solver@thinkzaar.io | Solver@Thinkzaar1! |
| ORG | org@thinkzaar.io | Org@Thinkzaar1! |
| USER | user@thinkzaar.io | Solver@Thinkzaar1! |
