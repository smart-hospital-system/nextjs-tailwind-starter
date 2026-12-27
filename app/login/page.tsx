import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getOptionalSession } from "@/lib/session";

export const metadata = {
  title: "ورود | سیستم بیمارستان",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Reading headers opts this page into dynamic rendering, so no database
  // access happens at build time.
  const { session, configured } = await getOptionalSession(await headers());
  const { next } = await searchParams;

  if (session) {
    redirect(next ?? "/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-6 dark:bg-gray-900">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <h1 className="mb-1 text-2xl font-bold text-gray-900 dark:text-white">
          ورود به سیستم
        </h1>
        <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
          لطفاً با حساب کاربری سازمانی خود وارد شوید.
        </p>
        {configured ? null : (
          <p
            role="status"
            className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
          >
            اتصال دیتابیس پیکربندی نشده است. فایل <code>.env.example</code> را
            به <code>.env</code> کپی کنید و <code>DATABASE_URL</code> و{" "}
            <code>BETTER_AUTH_SECRET</code> را مقداردهی کنید.
          </p>
        )}
        <LoginForm next={next ?? "/dashboard"} />
      </div>
    </main>
  );
}
