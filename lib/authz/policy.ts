import type { Role } from "./roles";

/**
 * Pure authorization policy — no database, no session, no I/O, so the whole
 * matrix is unit-testable.
 *
 * Scopes answer *which rows* a permission covers:
 * - `all`  — every row of the resource
 * - `own`  — rows belonging to the actor (their own record, their patients)
 * - `ward` — rows within the actor's assigned ward/unit
 * - `none` — denied
 */
export const RESOURCES = [
  "patient",
  "appointment",
  "encounter",
  "prescription",
  "lab_result",
  "invoice",
  "staff",
  "audit_log",
  "settings",
] as const;

export const ACTIONS = [
  "read",
  "create",
  "update",
  "delete",
  "approve",
  "export",
] as const;

export type Resource = (typeof RESOURCES)[number];
export type Action = (typeof ACTIONS)[number];
export type Scope = "all" | "own" | "ward" | "none";

export interface Actor {
  userId: string;
  email: string;
  name: string;
  roles: readonly Role[];
}

type ResourceRules = Partial<Record<Resource, Partial<Record<Action, Scope>>>>;
type PolicyMatrix = Record<Role, ResourceRules>;

/**
 * The matrix from the approved plan. ADMIN is handled as a wildcard in
 * `decision()` rather than repeated on every line.
 */
const MATRIX: PolicyMatrix = {
  ADMIN: {},

  DOCTOR: {
    patient: { read: "own", update: "own" },
    appointment: { read: "own", create: "own" },
    encounter: { read: "own", create: "own", update: "own" },
    prescription: { read: "own", create: "own" },
    lab_result: { read: "own" },
    staff: { read: "own" },
  },

  NURSE: {
    patient: { read: "ward" },
    appointment: { read: "ward" },
    encounter: { read: "ward", update: "ward" },
    lab_result: { read: "ward" },
    staff: { read: "own" },
  },

  PHARMACIST: {
    patient: { read: "own" },
    prescription: { read: "all", approve: "all" },
    staff: { read: "own" },
  },

  RECEPTION: {
    patient: { read: "all", create: "all", update: "all" },
    appointment: { read: "all", create: "all", update: "all" },
    invoice: { read: "all", create: "all" },
    staff: { read: "own" },
  },

  LAB: {
    patient: { read: "all" },
    lab_result: { read: "all", create: "all", update: "all" },
    staff: { read: "own" },
  },

  PATIENT: {
    patient: { read: "own" },
    appointment: { read: "own", create: "own" },
    encounter: { read: "own" },
    prescription: { read: "own" },
    lab_result: { read: "own" },
    invoice: { read: "own" },
    staff: { read: "own" },
  },
};

const SCOPE_RANK: Record<Scope, number> = { none: 0, own: 1, ward: 2, all: 3 };

/**
 * Resolves the widest scope any of the actor's roles grants for a pair.
 * Deny-by-default: no roles, unknown pair, or no grant all resolve to `none`.
 */
export function decision(
  actor: Pick<Actor, "roles"> | null | undefined,
  action: Action,
  resource: Resource,
): Scope {
  if (!actor || actor.roles.length === 0) return "none";
  if (actor.roles.includes("ADMIN")) return "all";

  let widest: Scope = "none";

  for (const role of actor.roles) {
    const granted = MATRIX[role]?.[resource]?.[action] ?? "none";
    if (SCOPE_RANK[granted] > SCOPE_RANK[widest]) {
      widest = granted;
    }
  }

  return widest;
}

/** True when the actor has any positive scope for the action/resource pair. */
export function can(
  actor: Pick<Actor, "roles"> | null | undefined,
  action: Action,
  resource: Resource,
): boolean {
  return decision(actor, action, resource) !== "none";
}

/** True when the actor may see every row, not just their own. */
export function canSeeAll(
  actor: Pick<Actor, "roles"> | null | undefined,
  action: Action,
  resource: Resource,
): boolean {
  return decision(actor, action, resource) === "all";
}
