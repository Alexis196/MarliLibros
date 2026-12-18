import { NextRequest, NextResponse } from 'next/server';

// Límite simple en memoria por IP + clave. Sirve contra abuso casual; en hosting
// serverless cada instancia lleva su propio contador, así que para una protección
// fuerte conviene sumar un límite a nivel plataforma (WAF) o un store compartido.
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  return fwd?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

export function rateLimit(req: NextRequest, key: string, max: number, windowMs: number): NextResponse | null {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
  }
  const id = `${key}:${clientIp(req)}`;
  const b = buckets.get(id);
  if (!b || b.resetAt < now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    return null;
  }
  b.count += 1;
  if (b.count > max) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Esperá un momento y probá de nuevo.', message: 'Demasiados intentos. Esperá un momento y probá de nuevo.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((b.resetAt - now) / 1000)) } }
    );
  }
  return null;
}
