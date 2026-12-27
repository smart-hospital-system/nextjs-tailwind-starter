/**
 * The fixed role catalogue. These values must match the rows seeded by the
 * initial migration (drizzle/0000_*.sql).
 */
export const ROLES = [
  "ADMIN",
  "DOCTOR",
  "NURSE",
  "PHARMACIST",
  "RECEPTION",
  "LAB",
  "PATIENT",
] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** Persian labels for the UI. */
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "مدیر سیستم",
  DOCTOR: "پزشک",
  NURSE: "پرستار",
  PHARMACIST: "داروساز",
  RECEPTION: "پذیرش",
  LAB: "آزمایشگاه",
  PATIENT: "بیمار",
};
