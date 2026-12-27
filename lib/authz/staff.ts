import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { user, userRole } from "@/db/schema";
import type { AppDatabase } from "@/db/types";
import { authorize } from "./actor";
import type { Actor } from "./policy";
import type { Role } from "./roles";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  roles: Role[];
}

/**
 * Lists staff visible to the actor.
 *
 * The scoping decision is taken *here*, in the data layer, from the policy
 * matrix — not in the page. An ADMIN gets everyone; everyone else gets only
 * their own record, because that is the widest scope their roles grant for
 * `read:staff`. The database does the filtering (WHERE), so no disallowed row
 * is ever loaded into memory.
 */
export async function listStaff(
  actor: Actor,
  db: AppDatabase = getDb(),
): Promise<StaffMember[]> {
  const { scope } = authorize(actor, "read", "staff");

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(scope === "all" ? undefined : eq(user.id, actor.userId))
    .orderBy(desc(user.createdAt));

  if (rows.length === 0) return [];

  const assignments = await db
    .select({ userId: userRole.userId, roleName: userRole.roleName })
    .from(userRole)
    .where(
      inArray(
        userRole.userId,
        rows.map((row) => row.id),
      ),
    );

  const rolesByUser = new Map<string, Role[]>();
  for (const assignment of assignments) {
    const existing = rolesByUser.get(assignment.userId) ?? [];
    existing.push(assignment.roleName as Role);
    rolesByUser.set(assignment.userId, existing);
  }

  return rows.map((row) => ({
    ...row,
    roles: rolesByUser.get(row.id) ?? [],
  }));
}
