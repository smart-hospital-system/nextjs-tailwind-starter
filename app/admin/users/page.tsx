import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ForbiddenNotice } from "@/components/forbidden-notice";
import { getDb } from "@/db";
import { safeRecordAuditEvent } from "@/lib/audit/log";
import { requireActor } from "@/lib/authz/actor";
import { ForbiddenError, UnauthorizedError } from "@/lib/authz/errors";
import { ROLE_LABELS } from "@/lib/authz/roles";
import { listStaff, type StaffMember } from "@/lib/authz/staff";

export const metadata = {
  title: "کاربران | سیستم بیمارستان",
};

export default async function AdminUsersPage() {
  const requestHeaders = await headers();

  let staff: StaffMember[];

  try {
    // Authorization lives on the server, next to the data — not in the page
    // markup and not only in middleware.
    const actor = await requireActor(requestHeaders);
    staff = await listStaff(actor);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login?next=/admin/users");
    }
    if (error instanceof ForbiddenError) {
      // Denied access attempts are themselves security events.
      await safeRecordAuditEvent(getDb(), {
        action: "authz.denied",
        outcome: "denied",
        resourceType: error.resource,
        metadata: { attempted: error.action, path: "/admin/users" },
      });
      return <ForbiddenNotice resource="فهرست کاربران" />;
    }
    throw error;
  }

  return (
    <main className="min-h-dvh bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-1 text-2xl font-bold text-gray-900 dark:text-white">
          کاربران
        </h1>
        <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
          {staff.length} کاربر در محدودهٔ دسترسی شما.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-700 dark:text-gray-400">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  نام
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  ایمیل
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  نقش‌ها
                </th>
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <tr
                  key={member.id}
                  className="border-b border-gray-100 last:border-0 dark:border-gray-700/60"
                >
                  <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                    {member.name}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    {member.email}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {member.roles.length === 0 ? (
                        <span className="text-gray-400">—</span>
                      ) : (
                        member.roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                          >
                            {ROLE_LABELS[role]}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
