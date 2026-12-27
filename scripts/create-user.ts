/**
 * Creates a staff account (public sign-up is intentionally disabled).
 *
 *   npm run user:create -- \
 *     --email doctor@hospital.example \
 *     --name "دکتر الف" \
 *     --role DOCTOR \
 *     --password 'at-least-12-characters'
 *
 * Pass --role more than once to grant several roles. Requires DATABASE_URL,
 * which is read from .env by the npm script (`node --env-file=.env`).
 */
import { parseArgs } from "node:util";
import { closeDb, getDb } from "@/db";
import { provisionUser, ProvisionError } from "@/lib/authz/provision";

function usage(): never {
  console.error(
    [
      "Usage: npm run user:create -- --email <email> --name <name> --password <password> --role <ROLE> [--role <ROLE>]",
      "",
      "Roles: ADMIN, DOCTOR, NURSE, PHARMACIST, RECEPTION, LAB, PATIENT",
    ].join("\n"),
  );
  process.exit(1);
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      password: { type: "string" },
      role: { type: "string", multiple: true },
      "granted-by": { type: "string" },
    },
    allowPositionals: false,
  });

  const { email, name, password } = values;
  const roles = values.role ?? [];

  if (!email || !name || !password || roles.length === 0) usage();

  try {
    const created = await provisionUser(getDb(), {
      email,
      name,
      password,
      roles,
      grantedBy: values["granted-by"] ?? null,
    });

    console.log(
      `Created ${created.email} (${created.id}) with roles: ${created.roles.join(", ")}`,
    );
  } catch (error) {
    if (error instanceof ProvisionError) {
      console.error(`Error: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
