import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

function isDocsSubdomainRequest(request: NextRequest): boolean {
  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? "";
  const host = forwardedHost || (request.headers.get("host")?.trim() ?? "");
  return host.toLowerCase().startsWith("docs.");
}

export async function middleware(request: NextRequest) {
  if (isDocsSubdomainRequest(request)) {
    const pathname = request.nextUrl.pathname;
    if (
      !pathname.startsWith("/docs") &&
      !pathname.startsWith("/api") &&
      !pathname.startsWith("/brand") &&
      !pathname.startsWith("/landing-gallery")
    ) {
      const rewritten = request.nextUrl.clone();
      rewritten.pathname =
        pathname === "/" ? "/docs" : `/docs${pathname}`;
      return NextResponse.rewrite(rewritten);
    }
    return NextResponse.next({ request });
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)",
  ],
};
