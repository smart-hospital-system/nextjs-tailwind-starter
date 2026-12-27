import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { getDb } from "@/db";
import { getAuth } from "@/lib/auth";
import { loadRoles } from "@/lib/authz/actor";
import { can } from "@/lib/authz/policy";
import { ROLE_LABELS } from "@/lib/authz/roles";

export const metadata = {
  title: "داشبورد | سیستم بیمارستان",
};

export default async function DashboardPage() {
  // Read the request headers *before* building the auth instance: evaluating
  // getAuth() inside the argument list would run during build-time prerendering
  // and fail on the missing DATABASE_URL.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });

  // The middleware already redirects when the cookie is missing, but a cookie
  // can be forged or expired — the real check happens here, on the server.
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const roles = await loadRoles(getDb(), session.user.id);

  return (
    <main className="min-h-dvh bg-gray-50 p-6 dark:bg-gray-900">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              داشبورد
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {session.user.name} — {session.user.email}
            </p>
            <p className="mt-2 flex flex-wrap gap-1">
              {roles.length === 0 ? (
                <span className="text-xs text-amber-700 dark:text-amber-400">
                  هیچ نقشی به این حساب اختصاص نیافته است.
                </span>
              ) : (
                roles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-800 dark:bg-gray-700 dark:text-gray-100"
                  >
                    {ROLE_LABELS[role]}
                  </span>
                ))
              )}
            </p>
          </div>
          <LogoutButton />
        </header>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
            وضعیت
          </h2>
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            نشست شما روی دیتابیس اعتبارسنجی شده است و دسترسی‌ها بر پایهٔ
            نقش‌های بالا اعمال می‌شوند.
          </p>
          {can({ roles }, "read", "staff") ? (
            <a
              href="/admin/users"
              className="mt-4 inline-block rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
            >
              مدیریت کاربران
            </a>
          ) : null}
        </section>
      </div>
    </main>
  );
}
