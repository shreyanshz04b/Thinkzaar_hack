import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9_-]+$/, 'Only lowercase letters, numbers, underscores, hyphens'),
  password: z
    .string()
    .min(10)
    .max(128)
    .regex(/[A-Z]/, 'Must contain uppercase')
    .regex(/[a-z]/, 'Must contain lowercase')
    .regex(/[0-9]/, 'Must contain number')
    .regex(/[^A-Za-z0-9]/, 'Must contain special character'),
  displayName: z.string().min(1).max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  password: z.string().min(1).max(128),
});

export const problemSchema = z.object({
  title: z.string().min(10).max(200).trim(),
  description: z.string().min(20).max(10000).trim(),
  tags: z.array(z.string().min(1).max(30)).min(1).max(10),
  status: z.enum(['DRAFT', 'OPEN']).optional().default('DRAFT'),
});

export const solutionSchema = z.object({
  title: z.string().min(5).max(200).trim(),
  body: z.string().min(20).max(50000).trim(),
  status: z.enum(['DRAFT', 'SUBMITTED']).optional().default('DRAFT'),
});

export const commentSchema = z.object({
  body: z.string().min(1).max(5000).trim(),
  parentId: z.string().uuid().optional(),
});

export const cursorSchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export function parseBody(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    return { data: null, errors };
  }
  return { data: result.data, errors: null };
}
