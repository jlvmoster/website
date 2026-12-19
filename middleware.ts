import { next } from "@vercel/functions";
import { lowercaseCanonicalLocation } from "./src/lib/canonicalPath.js";

// File-convention Routing Middleware. vercel.json redirects are case-sensitive
// and cannot lowercase a captured slug, so mixed-case routes 308 here.
export default function middleware(request: Request) {
  const url = new URL(request.url);
  const location = lowercaseCanonicalLocation(url.pathname, url.search);
  if (!location?.startsWith("/") || location.startsWith("//")) {
    return next();
  }

  return new Response(null, {
    status: 308,
    headers: { Location: location },
  });
}

export const config = {
  matcher: ["/((?!images/|_vercel/|.*\\..*).*)"],
};
