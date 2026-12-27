export function ForbiddenNotice({ resource }: { resource: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-6 dark:bg-gray-900">
      <div
        role="alert"
        className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm dark:border-red-900 dark:bg-gray-800"
      >
        <h1 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
          دسترسی مجاز نیست
        </h1>
        <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          نقش فعلی شما اجازهٔ مشاهدهٔ «{resource}» را ندارد. در صورت نیاز با
          مدیر سیستم تماس بگیرید.
        </p>
      </div>
    </main>
  );
}
