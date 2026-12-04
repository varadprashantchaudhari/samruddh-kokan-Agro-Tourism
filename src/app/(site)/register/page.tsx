import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getCustomer } from "@/lib/customer";
import { RegisterForm } from "@/components/AuthForms";

export const metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/account" } = await searchParams;
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/account";
  if (await getCustomer()) redirect(safe);
  const { t } = await getDict();
  return (
    <section className="px-4 py-16">
      <RegisterForm t={t.auth} next={safe} />
    </section>
  );
}
