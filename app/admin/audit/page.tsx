import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ForbiddenNotice } from "@/components/forbidden-notice";
import { getDb } from "@/db";
import { listAuditEvents } from "@/lib/audit/log";
import { requireActor } from "@/lib/authz/actor";
import { ForbiddenError, UnauthorizedError } from "@/lib/authz/errors";

export const metadata = {
  title: "گزارش حسابرسی | سیستم بیمارستان",
};

const OUTCOME_LABELS: Record<string, string> = {
  success: "موفق",
  failure: "ناموفق",
  denied: "رد شده",
};

const OUTCOME_CLASSES: Record<string, string> = {
  success:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  failure: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  denied: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
};

export default async function AuditPage() {
  const requestHeaders = await headers();

  let rows;

  try {
    const actor = await requireActor(requestHeaders);
    rows = await listAuditEvents(getDb(), actor, 50);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login?next=/admin/audit");
    }
    if (error instanceof ForbiddenError) {
      return <ForbiddenNotice resource="گزارش حسابرسی" />;
    }
    throw error;
  }

  return (
    <main className="min-h-dvh bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-1 text-2xl font-bold text-gray-900 dark:text-white">
          گزارش حسابرسی
        </h1>
        <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
          {rows.length} رویداد اخیر. این جدول فقط افزودنی است و رکوردها قابل
          ویرایش یا حذف نیستند.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500 dark:border-gray-700 dark:text-gray-400">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  زمان
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  کاربر
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  رویداد
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  منبع
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  نتیجه
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-gray-500 dark:text-gray-400"
                  >
                    هنوز رویدادی ثبت نشده است.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-gray-100 last:border-0 dark:border-gray-700/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-400">
                      {row.createdAt.toLocaleString("fa-IR")}
                    </td>
                    <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                      {row.actorEmail ?? row.actorId ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-700 dark:text-gray-300">
                      {row.action}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      {row.resourceType}
                      {row.resourceId ? ` · ${row.resourceId}` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          OUTCOME_CLASSES[row.outcome] ?? ""
                        }`}
                      >
                        {OUTCOME_LABELS[row.outcome] ?? row.outcome}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
