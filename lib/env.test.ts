// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, resetServerEnvCache } from "./env";

const validEnv = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/hospital",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
};

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
});

describe("getServerEnv", () => {
  it("returns validated values", () => {
    for (const [key, value] of Object.entries(validEnv)) {
      vi.stubEnv(key, value);
    }

    expect(getServerEnv()).toMatchObject(validEnv);
  });

  it("rejects a secret shorter than 32 characters", () => {
    vi.stubEnv("DATABASE_URL", validEnv.DATABASE_URL);
    vi.stubEnv("BETTER_AUTH_SECRET", "too-short");

    expect(() => getServerEnv()).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    vi.stubEnv("DATABASE_URL", "mysql://localhost/db");
    vi.stubEnv("BETTER_AUTH_SECRET", validEnv.BETTER_AUTH_SECRET);

    expect(() => getServerEnv()).toThrow(/postgres:\/\//);
  });

  it("lists every problem in one message", () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("BETTER_AUTH_SECRET", "");

    expect(() => getServerEnv()).toThrow(/DATABASE_URL[\s\S]*BETTER_AUTH_SECRET/);
  });
});
