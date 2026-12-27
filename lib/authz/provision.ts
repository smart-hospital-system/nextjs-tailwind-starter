import { eq } from "drizzle-orm";
import { account, user, userRole } from "@/db/schema";
import type { AppDatabase } from "@/db/types";
import { hashPassword } from "@/lib/password";
import { isRole, type Role } from "./roles";

/**
 * Staff account provisioning.
 *
 * Public sign-up is disabled (`disableSignUp: true` in lib/auth.ts): in a
 * hospital, an account is an employment artifact, not a self-service one. Users
 * are created by an administrator through this function (exposed as
 * `npm run user:create`).
 */

export class ProvisionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProvisionError";
  }
}

export interface ProvisionInput {
  email: string;
  name: string;
  password: string;
  roles: readonly string[];
  /** The administrator who created the account, for the role grant record. */
  grantedBy?: string | null;
}

/** Minimum length enforced here and in Better-Auth's own configuration. */
export const MIN_PASSWORD_LENGTH = 12;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function provisionUser(
  db: AppDatabase,
  input: ProvisionInput,
): Promise<{ id: string; email: string; roles: Role[] }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();

  if (!EMAIL_PATTERN.test(email)) {
    throw new ProvisionError(`invalid email address: ${input.email}`);
  }
  if (name.length === 0) {
    throw new ProvisionError("name is required");
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new ProvisionError(
      `password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }

  const roles = [...new Set(input.roles.map((role) => role.trim().toUpperCase()))];
  if (roles.length === 0) {
    throw new ProvisionError("at least one role is required");
  }

  const unknown = roles.filter((role) => !isRole(role));
  if (unknown.length > 0) {
    throw new ProvisionError(`unknown role(s): ${unknown.join(", ")}`);
  }

  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existing.length > 0) {
    throw new ProvisionError(`an account already exists for ${email}`);
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id,
      email,
      name,
      // No mail server in phase 1, so there is no verification link to send.
      // The account is vouched for by the administrator who creates it.
      emailVerified: true,
    });

    await tx.insert(account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: passwordHash,
    });

    await tx.insert(userRole).values(
      roles.map((role) => ({
        userId: id,
        roleName: role,
        grantedBy: input.grantedBy ?? null,
      })),
    );
  });

  return { id, email, roles: roles as Role[] };
}
