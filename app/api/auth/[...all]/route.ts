import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

/**
 * Better-Auth catch-all endpoint: /api/auth/sign-in/email, /sign-out,
 * /get-session, /session, ...
 *
 * The auth instance is resolved per request (see lib/auth.ts) so that module
 * evaluation during `next build` never needs a database.
 */
export const { GET, POST } = toNextJsHandler((request) =>
  getAuth().handler(request),
);
