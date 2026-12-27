import { getAuth } from "./auth";

export type Session = Awaited<
  ReturnType<ReturnType<typeof getAuth>["api"]["getSession"]>
>;

/**
 * Reads the session for the given request headers, degrading gracefully when
 * the deployment is not configured yet.
 *
 * Why catch: the login page is the only way into the app. If `DATABASE_URL` or
 * `BETTER_AUTH_SECRET` is missing, `getServerEnv()` throws, and an uncaught
 * error there turns the entry point into a 500 — leaving someone setting the
 * project up with no page at all. Treating an unconfigured deployment as
 * "not signed in" only ever *reduces* privilege, so it cannot leak data.
 *
 * This is not a security escape hatch: authorization decisions (lib/authz) use
 * `requireSession`, which fails closed with the original configuration error.
 */
export async function getOptionalSession(
  headers: Headers,
): Promise<{ session: Session | null; configured: boolean }> {
  try {
    const session = await getAuth().api.getSession({ headers });
    return { session, configured: true };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Invalid server environment")
    ) {
      if (process.env.NODE_ENV !== "test") {
        console.warn(
          "[auth] environment is not configured; treating request as signed out",
        );
      }
      return { session: null, configured: false };
    }
    throw error;
  }
}
