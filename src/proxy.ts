import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Refresh the Supabase auth session and guard protected /admin routes.
 */
export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const { pathname } = url;

  // Admin APIs perform their own authorization checks in their handlers.
  const isProtected =
    pathname.startsWith('/admin') && !pathname.startsWith('/admin/login');

  if (!isProtected) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return redirectToLogin(url, pathname, 'verification_failed');
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirectToLogin(url, pathname, undefined, response);
  }

  return response;
}

function redirectToLogin(
  url: NextRequest['nextUrl'],
  pathname: string,
  error?: string,
  response?: NextResponse,
) {
  const loginUrl = url.clone();
  loginUrl.pathname = '/admin/login';
  loginUrl.search = '';
  loginUrl.searchParams.set('next', pathname);
  if (error) loginUrl.searchParams.set('error', error);

  const redirect = NextResponse.redirect(loginUrl);
  response?.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ['/admin/:path*'],
};
