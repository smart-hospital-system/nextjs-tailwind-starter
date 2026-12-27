// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { user, userRole } from "@/db/schema";
import { createTestDb, type TestDb } from "@/tests/support/db";
import type { Actor } from "./policy";
import { ForbiddenError } from "./errors";
import { listStaff } from "./staff";

let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();

  await ctx.db.insert(user).values([
    { id: "admin", email: "admin@example.com", name: "Admin" },
    { id: "doc-a", email: "doc-a@example.com", name: "Doctor A" },
    { id: "doc-b", email: "doc-b@example.com", name: "Doctor B" },
  ]);

  await ctx.db.insert(userRole).values([
    { userId: "admin", roleName: "ADMIN" },
    { userId: "doc-a", roleName: "DOCTOR" },
    { userId: "doc-b", roleName: "DOCTOR" },
  ]);
});

afterAll(async () => {
  await ctx.close();
});

function actor(id: string, roles: Actor["roles"]): Actor {
  return { userId: id, email: `${id}@example.com`, name: id, roles };
}

describe("listStaff scoping", () => {
  it("returns every staff member to an ADMIN, with roles attached", async () => {
    const rows = await listStaff(actor("admin", ["ADMIN"]), ctx.db);

    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.id === "doc-a")?.roles).toEqual(["DOCTOR"]);
  });

  it("returns only the actor's own record for a DOCTOR (own scope)", async () => {
    const rows = await listStaff(actor("doc-a", ["DOCTOR"]), ctx.db);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe("doc-a");
  });

  it("never returns another clinician's row to a DOCTOR", async () => {
    const rows = await listStaff(actor("doc-a", ["DOCTOR"]), ctx.db);

    expect(rows.map((row) => row.id)).not.toContain("doc-b");
  });

  it("rejects a role with no staff read permission at all", async () => {
    await expect(
      listStaff(actor("ghost", []), ctx.db),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
