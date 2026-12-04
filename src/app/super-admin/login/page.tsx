import Link from "next/link";
import { redirect } from "next/navigation";
import { isSuperAdmin, superAdminEmail } from "@/lib/auth";
import { SuperAdminLoginForm } from "./LoginForm";

export const metadata = { title: "Super Admin Login", robots: { index: false } };

export default async function SuperAdminLoginPage() {
  if (await isSuperAdmin()) redirect("/super-admin");
  return (
    <main className="relative grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-card p-8 shadow-sm ring-1 ring-line">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-palm-dark text-2xl text-white">🛡️</div>
        <h1 className="mt-4 text-center text-2xl text-palm-dark">Super Admin</h1>
        <p className="mt-1 text-center text-xs text-ink-soft">System · Models · MongoDB &amp; Image Storage Live Status</p>
        <SuperAdminLoginForm superAdminEmail={superAdminEmail()} />
      </div>
      <Link
        href="/admin/login"
        className="fixed bottom-4 left-4 rounded-full bg-card/90 px-3.5 py-1.5 text-xs font-semibold text-ink-soft shadow-sm ring-1 ring-line hover:text-palm-dark"
      >
        ← Admin Login
      </Link>
    </main>
  );
}
