import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { getAuth } from "@/lib/auth";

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
          </div>
          <LogoutButton />
        </header>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
            وضعیت
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            ورود با نشست مبتنی بر دیتابیس فعال است. نقش‌ها و دسترسی‌های
            نقش‌محور در گام بعدی (P3) روی همین صفحه نمایش داده می‌شوند.
          </p>
        </section>
      </div>
    </main>
  );
}
