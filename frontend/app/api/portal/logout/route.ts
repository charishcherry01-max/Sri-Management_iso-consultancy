import { NextResponse } from 'next/server';
import { CLIENT_COOKIE_NAME, getCookieOptions } from '@/lib/portalAuth';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(CLIENT_COOKIE_NAME, '', getCookieOptions(0));
  return response;
}
