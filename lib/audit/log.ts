import { desc, eq } from "drizzle-orm";
import { auditLog } from "@/db/schema";
import type { AppDatabase } from "@/db/types";
import { authorize } from "@/lib/authz/actor";
import type { Actor } from "@/lib/authz/policy";

/**
 * Append-only audit trail.
 *
 * The table has a trigger that rejects UPDATE and DELETE (see the initial
 * migration), so the only supported operation is INSERT. That is intentional:
 * a trail an administrator can edit is not an audit trail.
 */

export type AuditOutcome = "success" | "failure" | "denied";

export interface AuditEvent {
  actorId?: string | null;
  actorEmail?: string | null;
  /** Dotted verb, e.g. "auth.login", "patient.update", "authz.denied". */
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome?: AuditOutcome;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

export type AuditRow = typeof auditLog.$inferSelect;

/** Writes one audit row. Throws if the write fails. */
export async function recordAuditEvent(
  db: AppDatabase,
  event: AuditEvent,
): Promise<AuditRow> {
  const [row] = await db
    .insert(auditLog)
    .values({
      actorId: event.actorId ?? null,
      actorEmail: event.actorEmail ?? null,
      action: event.action,
      outcome: event.outcome ?? "success",
      resourceType: event.resourceType,
      resourceId: event.resourceId ?? null,
      ipAddress: event.ipAddress ?? null,
      userAgent: event.userAgent ?? null,
      metadata: event.metadata ?? {},
    })
    .returning();

  if (!row) throw new Error("audit log insert returned no row");
  return row;
}

/**
 * Best-effort variant for paths where failing the audit write must not fail the
 * user's request (for example, a successful sign-in). It still logs loudly to
 * stderr, so a broken trail is noticed instead of silently disappearing.
 */
export async function safeRecordAuditEvent(
  db: AppDatabase,
  event: AuditEvent,
): Promise<boolean> {
  try {
    await recordAuditEvent(db, event);
    return true;
  } catch (error) {
    console.error("[audit] failed to write audit event", event.action, error);
    return false;
  }
}

/**
 * Newest audit rows the actor may read. Permission is checked against the
 * policy matrix first, so a non-admin never reaches the query.
 */
export async function listAuditEvents(
  db: AppDatabase,
  actor: Actor,
  limit = 50,
): Promise<AuditRow[]> {
  const { scope } = authorize(actor, "read", "audit_log");

  const query = db.select().from(auditLog).orderBy(desc(auditLog.createdAt));

  if (scope === "all") {
    return query.limit(limit);
  }

  // "own": only the actor's own events.
  return query.where(eq(auditLog.actorId, actor.userId)).limit(limit);
}
