import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminEmail, isAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Admin login", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="relative grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-card p-8 shadow-sm ring-1 ring-line">
        <Image
          src="/logo.png"
          alt="Samruddh Kokan"
          width={56}
          height={56}
          className="mx-auto h-14 w-14 rounded-full object-cover ring-1 ring-line"
        />
        <h1 className="mt-4 text-center text-2xl text-palm-dark">Admin · प्रशासक</h1>
        {!process.env.ADMIN_PASSWORD && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            ADMIN_PASSWORD environment variable is not set.
          </p>
        )}
        <LoginForm adminEmail={adminEmail()} />
      </div>
      <Link
        href="/super-admin"
        className="fixed bottom-4 right-4 rounded-full bg-card/90 px-3.5 py-1.5 text-xs font-semibold text-ink-soft shadow-sm ring-1 ring-line transition hover:text-palm-dark"
      >
        Super Admin →
      </Link>
    </main>
  );
}
