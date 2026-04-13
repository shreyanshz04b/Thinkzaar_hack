import { v4 as uuidv4 } from 'uuid';

export function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function uniqueSlug(text) {
  const base = slugify(text);
  const suffix = uuidv4().slice(0, 8);
  return `${base}-${suffix}`;
}
