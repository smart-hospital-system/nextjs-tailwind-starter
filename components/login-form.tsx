"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const { error: signInError } = await authClient.signIn.email({
      email,
      password,
    });

    if (signInError) {
      // Deliberately generic: never reveal whether the email exists.
      setError("ایمیل یا رمز عبور نادرست است.");
      setPending(false);
      return;
    }

    router.replace(next.startsWith("/") ? next : "/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1 text-sm text-gray-700 dark:text-gray-300">
        ایمیل
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:focus-visible:ring-gray-100"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-gray-700 dark:text-gray-300">
        رمز عبور
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:focus-visible:ring-gray-100"
        />
      </label>

      {error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-lg bg-gray-900 px-4 py-2 font-medium text-white transition-colors hover:bg-gray-700 disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
      >
        {pending ? "در حال ورود…" : "ورود"}
      </button>
    </form>
  );
}
