import { NextResponse } from 'next/server';

export function ok(data, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function created(data) {
  return ok(data, 201);
}

export function badRequest(message, errors = null) {
  return NextResponse.json({ success: false, message, errors }, { status: 400 });
}

export function unauthorized(message = 'Unauthorized') {
  return NextResponse.json({ success: false, message }, { status: 401 });
}

export function forbidden(message = 'Forbidden') {
  return NextResponse.json({ success: false, message }, { status: 403 });
}

export function notFound(message = 'Not found') {
  return NextResponse.json({ success: false, message }, { status: 404 });
}

export function conflict(message = 'Conflict') {
  return NextResponse.json({ success: false, message }, { status: 409 });
}

export function tooManyRequests(reset) {
  return NextResponse.json(
    { success: false, message: 'Rate limit exceeded', reset },
    {
      status: 429,
      headers: { 'Retry-After': String(Math.ceil((reset - Date.now()) / 1000)) },
    }
  );
}

export function serverError(message = 'Internal server error') {
  return NextResponse.json({ success: false, message }, { status: 500 });
}
