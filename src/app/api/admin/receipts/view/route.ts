import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { RECEIPTS_BUCKET } from '@/lib/storage';

// Los comprobantes viven en un bucket privado: acá se genera una URL firmada de corta
// duración. Acepta el path guardado (uuid.ext) o una URL pública vieja de antes de la migración.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const raw = req.nextUrl.searchParams.get('f') ?? '';
  const name = raw.split('?')[0].split('/').pop() ?? '';
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/i.test(name)) {
    return NextResponse.json({ error: 'Comprobante inválido.' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin.storage.from(RECEIPTS_BUCKET).createSignedUrl(name, 60);
  if (error || !data) {
    return NextResponse.json({ error: 'No pudimos abrir el comprobante.' }, { status: 404 });
  }
  return NextResponse.redirect(data.signedUrl);
}
