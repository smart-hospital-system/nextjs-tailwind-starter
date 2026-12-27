import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id parameters, in one place so that hashes written by the auth layer
 * and by the provisioning script are interchangeable.
 *
 * Values follow the OWASP Password Storage Cheat Sheet's baseline for Argon2id
 * (19 MiB memory, 2 iterations, 1 lane). Raising them is safe — Argon2 encodes
 * its parameters in the hash, so old hashes keep verifying — but it must be
 * done here, not at a call site.
 */
export const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export function verifyPassword(
  storedHash: string,
  password: string,
): Promise<boolean> {
  return verify(storedHash, password);
}
