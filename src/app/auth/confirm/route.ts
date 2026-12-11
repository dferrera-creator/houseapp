import { type EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-redirect';
import { createClient } from '@/lib/supabase/server';

/** Destino del enlace del correo: canjea el token y manda a la persona a donde iba. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const type = (searchParams.get('type') ?? 'email') as EmailOtpType;
  const siguiente = safeNext(searchParams.get('siguiente'));

  if (tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(siguiente, origin));
  }
  return NextResponse.redirect(new URL(`/entrar?error=enlace&siguiente=${encodeURIComponent(siguiente)}`, origin));
}
