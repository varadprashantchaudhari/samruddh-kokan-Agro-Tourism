import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getCustomer } from "@/lib/customer";
import { LoginForm } from "@/components/AuthForms";

export const metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/account" } = await searchParams;
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/account";
  if (await getCustomer()) redirect(safe);
  const { t } = await getDict();
  return (
    <section className="px-4 py-16">
      <LoginForm t={t.auth} next={safe} />
    </section>
  );
}
