import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Next.js middleware for API authentication
 * API auth is also handled in server.ts for custom server deployments
 */
export default function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Only handle API routes
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Skip auth for whitelisted endpoints
  const isVerifyEndpoint = pathname === '/api/auth/verify';
  if (isVerifyEndpoint) {
    return NextResponse.next();
  }

  // Read API key from env
  const apiAccessKey = process.env.API_ACCESS_KEY;

  // If no API key configured, allow all requests
  if (!apiAccessKey || apiAccessKey.length === 0) {
    return NextResponse.next();
  }

  // Check x-api-key header
  const providedKey = request.headers.get('x-api-key');

  if (!providedKey || providedKey !== apiAccessKey) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Valid API key required' },
      { status: 401 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/:path*']
};
