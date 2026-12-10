import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/core/redirect';
import { createUserClient } from '@/lib/server/supabase-user';

export async function POST(request: NextRequest) {
  const supabase = await createUserClient();
  await supabase.auth.signOut();
  // Optionally go somewhere on this site afterwards, such as signing in
  // with another account to accept an invite.
  const form = await request.formData().catch(() => null);
  const next = form?.get('next');
  const to = typeof next === 'string' && next ? safeNextPath(next) : '/';
  return NextResponse.redirect(new URL(to, request.url), { status: 303 });
}
