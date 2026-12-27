// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { user, userRole } from "@/db/schema";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { ForbiddenError } from "@/lib/authz/errors";
import type { Actor } from "@/lib/authz/policy";
import {
  listAuditEvents,
  recordAuditEvent,
  safeRecordAuditEvent,
} from "./log";

let ctx: TestDb;

beforeAll(async () => {
  ctx = await createTestDb();

  await ctx.db.insert(user).values([
    { id: "admin", email: "admin@example.com", name: "Admin" },
    { id: "doc-a", email: "doc-a@example.com", name: "Doctor A" },
  ]);

  await ctx.db.insert(userRole).values([
    { userId: "admin", roleName: "ADMIN" },
    { userId: "doc-a", roleName: "DOCTOR" },
  ]);
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function actor(id: string, roles: Actor["roles"]): Actor {
  return { userId: id, email: `${id}@example.com`, name: id, roles };
}

describe("recordAuditEvent", () => {
  it("stores an event with safe defaults", async () => {
    const row = await recordAuditEvent(ctx.db, {
      actorId: "doc-a",
      action: "patient.read",
      resourceType: "patient",
      resourceId: "p-1",
    });

    expect(row.id).toBeTruthy();
    expect(row.outcome).toBe("success");
    expect(row.metadata).toEqual({});
    expect(row.createdAt).toBeInstanceOf(Date);
  });

  it("round-trips outcome, metadata and request context", async () => {
    const row = await recordAuditEvent(ctx.db, {
      actorId: "admin",
      actorEmail: "admin@example.com",
      action: "patient.delete",
      outcome: "denied",
      resourceType: "patient",
      resourceId: "p-9",
      ipAddress: "10.0.0.7",
      userAgent: "vitest",
      metadata: { reason: "not the treating physician" },
    });

    expect(row.outcome).toBe("denied");
    expect(row.actorEmail).toBe("admin@example.com");
    expect(row.ipAddress).toBe("10.0.0.7");
    expect(row.metadata).toEqual({ reason: "not the treating physician" });
  });

  it("rejects an actor id that does not exist (referential integrity)", async () => {
    await expect(
      recordAuditEvent(ctx.db, {
        actorId: "ghost",
        action: "auth.login",
        resourceType: "session",
      }),
    ).rejects.toThrow();
  });
});

describe("safeRecordAuditEvent", () => {
  it("returns true when the row is written", async () => {
    await expect(
      safeRecordAuditEvent(ctx.db, {
        actorId: "admin",
        action: "auth.login",
        resourceType: "session",
      }),
    ).resolves.toBe(true);
  });

  it("returns false and logs instead of throwing", async () => {
    const written = await safeRecordAuditEvent(ctx.db, {
      actorId: "ghost",
      action: "auth.login",
      resourceType: "session",
    });

    expect(written).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });
});

describe("listAuditEvents", () => {
  it("lets an ADMIN read the trail, newest first", async () => {
    const rows = await listAuditEvents(ctx.db, actor("admin", ["ADMIN"]), 100);

    expect(rows.length).toBeGreaterThan(0);
    const timestamps = rows.map((row) => row.createdAt.getTime());
    expect(timestamps).toEqual([...timestamps].sort((a, b) => b - a));
  });

  it("denies a DOCTOR before the query runs", async () => {
    await expect(
      listAuditEvents(ctx.db, actor("doc-a", ["DOCTOR"])),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("caps the result size", async () => {
    const rows = await listAuditEvents(ctx.db, actor("admin", ["ADMIN"]), 2);
    expect(rows).toHaveLength(2);
  });
});
