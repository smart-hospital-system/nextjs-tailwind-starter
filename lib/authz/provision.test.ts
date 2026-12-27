// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { account, user, userRole } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { ProvisionError, provisionUser } from "./provision";

let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();
});

afterAll(async () => {
  await ctx.close();
});

const VALID = {
  email: "Doctor.A@Example.com",
  name: "دکتر الف",
  password: "correct horse battery staple",
  roles: ["doctor"],
};

describe("provisionUser", () => {
  it("creates the user, a credential account and the role grant", async () => {
    const created = await provisionUser(ctx.db, VALID);

    const [row] = await ctx.db
      .select()
      .from(user)
      .where(eq(user.id, created.id));

    expect(row?.email).toBe("doctor.a@example.com");
    expect(row?.emailVerified).toBe(true);

    const [credential] = await ctx.db
      .select()
      .from(account)
      .where(eq(account.userId, created.id));

    expect(credential?.providerId).toBe("credential");
    expect(credential?.accountId).toBe(created.id);
    expect(credential?.password).toMatch(/^\$argon2id\$/);

    const grants = await ctx.db
      .select()
      .from(userRole)
      .where(eq(userRole.userId, created.id));

    expect(grants.map((grant) => grant.roleName)).toEqual(["DOCTOR"]);
  });

  it("stores a password hash that verifies, and not the password itself", async () => {
    const created = await provisionUser(ctx.db, {
      ...VALID,
      email: "hash-check@example.com",
    });

    const [credential] = await ctx.db
      .select()
      .from(account)
      .where(eq(account.userId, created.id));

    expect(credential?.password).not.toContain(VALID.password);
    await expect(
      verifyPassword(credential?.password ?? "", VALID.password),
    ).resolves.toBe(true);
    await expect(
      verifyPassword(credential?.password ?? "", "wrong password"),
    ).resolves.toBe(false);
  });

  it("normalises roles and de-duplicates repeats", async () => {
    const created = await provisionUser(ctx.db, {
      ...VALID,
      email: "multi@example.com",
      roles: ["Nurse", "nurse", "RECEPTION"],
    });

    expect(created.roles.sort()).toEqual(["NURSE", "RECEPTION"]);
  });

  it("records who granted the roles", async () => {
    const admin = await provisionUser(ctx.db, {
      ...VALID,
      email: "granting-admin@example.com",
      roles: ["ADMIN"],
    });

    const created = await provisionUser(ctx.db, {
      ...VALID,
      email: "granted@example.com",
      grantedBy: admin.id,
    });

    const [grant] = await ctx.db
      .select()
      .from(userRole)
      .where(eq(userRole.userId, created.id));

    expect(grant?.grantedBy).toBe(admin.id);
  });

  it("rejects a duplicate email", async () => {
    await expect(
      provisionUser(ctx.db, { ...VALID, email: "doctor.a@example.com" }),
    ).rejects.toBeInstanceOf(ProvisionError);
  });

  it("rejects an unknown role", async () => {
    await expect(
      provisionUser(ctx.db, {
        ...VALID,
        email: "bad-role@example.com",
        roles: ["SUPERUSER"],
      }),
    ).rejects.toThrow(/unknown role/);
  });

  it("rejects a short password", async () => {
    await expect(
      provisionUser(ctx.db, {
        ...VALID,
        email: "short@example.com",
        password: "short",
      }),
    ).rejects.toThrow(/at least 12/);
  });

  it("rejects a malformed email", async () => {
    await expect(
      provisionUser(ctx.db, { ...VALID, email: "not-an-email" }),
    ).rejects.toThrow(/invalid email/);
  });

  it("leaves no partial rows when a role is invalid", async () => {
    await expect(
      provisionUser(ctx.db, {
        ...VALID,
        email: "atomic@example.com",
        roles: ["DOCTOR", "NOPE"],
      }),
    ).rejects.toBeInstanceOf(ProvisionError);

    const rows = await ctx.db
      .select()
      .from(user)
      .where(eq(user.email, "atomic@example.com"));

    expect(rows).toHaveLength(0);
  });
});
