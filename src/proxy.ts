import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

const PUBLIC_ROUTES = ["/login", "/signup", "/forgot-password", "/update-password", "/auth/confirm"]
// A recovery link establishes a session on the way to /update-password, and an
// already-authenticated user should still be able to reach these two routes
// instead of being bounced home like the other public routes.
const ROUTES_ALLOWED_WHEN_LOGGED_IN = ["/update-password", "/auth/confirm"]

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const pathname = request.nextUrl.pathname
  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route))
  const isAllowedWhenLoggedIn = ROUTES_ALLOWED_WHEN_LOGGED_IN.some((route) =>
    pathname.startsWith(route)
  )

  // getClaims checks the signature locally, and the authenticated layout still asks Supabase for the user.
  // Public routes ask Supabase too: a revoked session with a valid signature would loop between /login and /.
  const user = isPublicRoute
    ? (await supabase.auth.getUser()).data.user
    : (await supabase.auth.getClaims()).data?.claims

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  if (user && isPublicRoute && !isAllowedWhenLoggedIn) {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|serwist|~offline|api/cron|.*\\.png$).*)",
  ],
}
