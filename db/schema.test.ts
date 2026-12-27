// @vitest-environment node
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { auditLog, role, user, userRole } from "./schema";

let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();
});

afterAll(async () => {
  await ctx.close();
});

async function createUser(id: string, email: string) {
  await ctx.db.insert(user).values({ id, email, name: id });
}

/**
 * Drizzle wraps query failures, so the database's own message arrives in
 * `cause`. Assert on both to prove the *trigger* fired rather than a
 * client-side guard.
 */
async function expectMutationBlocked(run: () => Promise<unknown>) {
  const error = await run().then(
    () => null,
    (cause: unknown) => cause as Error & { cause?: Error },
  );

  expect(error).not.toBeNull();
  expect(`${error?.message} ${error?.cause?.message ?? ""}`).toMatch(
    /append-only/i,
  );
}

describe("migrations", () => {
  it("seeds the fixed role catalogue", async () => {
    const rows = await ctx.db.select().from(role);
    const names = rows.map((row) => row.name).sort();

    expect(names).toEqual([
      "ADMIN",
      "DOCTOR",
      "LAB",
      "NURSE",
      "PATIENT",
      "PHARMACIST",
      "RECEPTION",
    ]);
  });
});

describe("user table", () => {
  it("rejects duplicate email addresses", async () => {
    await createUser("u1", "dup@example.com");

    await expect(createUser("u2", "dup@example.com")).rejects.toThrow();
  });
});

describe("user_role table", () => {
  it("rejects unknown roles (foreign key)", async () => {
    await createUser("u3", "u3@example.com");

    await expect(
      ctx.db.insert(userRole).values({ userId: "u3", roleName: "WIZARD" }),
    ).rejects.toThrow();
  });

  it("removes assignments when the user is deleted (cascade)", async () => {
    await createUser("u4", "u4@example.com");
    await ctx.db.insert(userRole).values({ userId: "u4", roleName: "DOCTOR" });

    await ctx.db.delete(user).where(eq(user.id, "u4"));

    const remaining = await ctx.db
      .select()
      .from(userRole)
      .where(eq(userRole.userId, "u4"));
    expect(remaining).toHaveLength(0);
  });
});

describe("audit_log table", () => {
  it("accepts inserts", async () => {
    await ctx.db.insert(auditLog).values({
      action: "user.login",
      resourceType: "session",
      metadata: { via: "password" },
    });

    const rows = await ctx.db.select().from(auditLog);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]?.metadata).toEqual({ via: "password" });
  });

  it("blocks updates at the database level (append-only)", async () => {
    await expectMutationBlocked(() =>
      ctx.db.update(auditLog).set({ action: "tampered" }),
    );
  });

  it("blocks deletes at the database level (append-only)", async () => {
    await expectMutationBlocked(() => ctx.db.delete(auditLog));
  });
});
