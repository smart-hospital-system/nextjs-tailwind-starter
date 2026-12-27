// @vitest-environment node
import { describe, expect, it } from "vitest";
import { can, decision, type Actor, type Action, type Resource } from "./policy";
import type { Role } from "./roles";

function actorWith(...roles: Role[]): Actor {
  return { userId: "u1", email: "u1@example.com", name: "User", roles };
}

describe("deny by default", () => {
  it("denies when there is no actor", () => {
    expect(can(null, "read", "patient")).toBe(false);
    expect(decision(undefined, "read", "patient")).toBe("none");
  });

  it("denies an actor with no roles", () => {
    expect(can(actorWith(), "read", "patient")).toBe(false);
  });

  it("denies unknown action/resource pairs", () => {
    expect(can(actorWith("DOCTOR"), "delete", "settings")).toBe(false);
  });
});

describe("ADMIN", () => {
  const admin = actorWith("ADMIN");

  it.each<[Action, Resource]>([
    ["read", "patient"],
    ["update", "settings"],
    ["delete", "staff"],
    ["export", "audit_log"],
    ["approve", "prescription"],
  ])("has full access to %s:%s", (action, resource) => {
    expect(decision(admin, action, resource)).toBe("all");
  });
});

describe("DOCTOR", () => {
  const doctor = actorWith("DOCTOR");

  it.each<[Action, Resource]>([
    ["read", "patient"],
    ["update", "patient"],
    ["create", "appointment"],
    ["read", "encounter"],
    ["create", "prescription"],
    ["read", "lab_result"],
  ])("can %s:%s scoped to own", (action, resource) => {
    expect(decision(doctor, action, resource)).toBe("own");
  });

  it.each<[Action, Resource]>([
    ["delete", "patient"],
    ["read", "settings"],
    ["read", "audit_log"],
    ["create", "invoice"],
  ])("cannot %s:%s", (action, resource) => {
    expect(can(doctor, action, resource)).toBe(false);
  });
});

describe("NURSE", () => {
  const nurse = actorWith("NURSE");

  it("sees encounters in own ward only", () => {
    expect(decision(nurse, "read", "encounter")).toBe("ward");
  });

  it("cannot prescribe", () => {
    expect(can(nurse, "create", "prescription")).toBe(false);
  });
});

describe("PHARMACIST", () => {
  const pharmacist = actorWith("PHARMACIST");

  it("dispatches prescriptions system-wide", () => {
    expect(decision(pharmacist, "approve", "prescription")).toBe("all");
  });

  it("cannot write clinical records", () => {
    expect(can(pharmacist, "update", "encounter")).toBe(false);
  });
});

describe("RECEPTION", () => {
  const reception = actorWith("RECEPTION");

  it("registers and updates patients", () => {
    expect(decision(reception, "create", "patient")).toBe("all");
    expect(decision(reception, "update", "patient")).toBe("all");
  });

  it("cannot read clinical encounters", () => {
    expect(can(reception, "read", "encounter")).toBe(false);
  });
});

describe("LAB", () => {
  const lab = actorWith("LAB");

  it("writes lab results", () => {
    expect(decision(lab, "create", "lab_result")).toBe("all");
  });

  it("cannot read invoices", () => {
    expect(can(lab, "read", "invoice")).toBe(false);
  });
});

describe("PATIENT", () => {
  const patient = actorWith("PATIENT");

  it("reads only their own data", () => {
    expect(decision(patient, "read", "encounter")).toBe("own");
    expect(decision(patient, "read", "invoice")).toBe("own");
  });

  it("cannot manage staff or settings", () => {
    expect(can(patient, "read", "settings")).toBe(false);
    expect(can(patient, "update", "staff")).toBe(false);
  });
});

describe("multiple roles", () => {
  it("takes the widest scope across the actor's roles", () => {
    const actor = actorWith("NURSE", "RECEPTION");

    expect(decision(actor, "read", "patient")).toBe("all");
    expect(decision(actor, "read", "encounter")).toBe("ward");
  });

  it("keeps the least privilege for pairs no role grants", () => {
    expect(can(actorWith("NURSE", "LAB"), "read", "invoice")).toBe(false);
  });
});
