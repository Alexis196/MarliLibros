import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase-server';

// A donde vuelve el navegador después de Google (flujo OAuth PKCE de Supabase).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // Solo rutas internas (evita redirects a otros hosts con "//", "\\" o "@").
  const rawNext = searchParams.get('next') ?? '/admin';
  const next = /^\/(?![/\\])[A-Za-z0-9\-._~/]*$/.test(rawNext) ? rawNext : '/admin';

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth`);
}
