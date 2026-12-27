import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userRole, type user } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import type { Session } from "@/lib/session";
import { ForbiddenError, UnauthorizedError } from "./errors";
import { can, decision, type Action, type Actor, type Resource } from "./policy";
import type { Role } from "./roles";
import type { AppDatabase } from "@/db/types";

export type UserRow = typeof user.$inferSelect;

/**
 * Loads a user's roles. Accepts an explicit database handle so the same code
 * path is exercised by the PGlite tests.
 */
export async function loadRoles(
  db: AppDatabase,
  userId: string,
): Promise<Role[]> {
  const rows = await db
    .select({ roleName: userRole.roleName })
    .from(userRole)
    .where(eq(userRole.userId, userId));

  return rows.map((row) => row.roleName as Role);
}

/** Resolves the authenticated actor, or throws UnauthorizedError. */
export async function requireActor(headers: Headers): Promise<Actor> {
  const session: Session = await getAuth().api.getSession({ headers });

  if (!session?.user) {
    throw new UnauthorizedError();
  }

  const roles = await loadRoles(getDb(), session.user.id);

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    roles,
  };
}

/** Throws ForbiddenError when the matrix denies the action. */
export function assertPermission(
  actor: Actor,
  action: Action,
  resource: Resource,
): void {
  if (!can(actor, action, resource)) {
    throw new ForbiddenError(action, resource);
  }
}

/**
 * Like assertPermission, but also returns the resolved scope so repositories
 * can narrow their queries instead of loading and filtering in memory.
 */
export function authorize(
  actor: Actor | null,
  action: Action,
  resource: Resource,
) {
  if (!actor) throw new UnauthorizedError();

  const scope = decision(actor, action, resource);
  if (scope === "none") throw new ForbiddenError(action, resource);

  return { actor, scope };
}
