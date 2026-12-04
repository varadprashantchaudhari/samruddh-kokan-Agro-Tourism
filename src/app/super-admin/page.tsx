import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { getSystemStatus } from "@/lib/system-status";
import { superAdminLogout } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Super Admin · System Status", robots: { index: false } };

function formatBytes(bytes?: number | null) {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function pct(used?: number, total?: number) {
  if (!used || !total || total <= 0) return 0;
  return Math.min(100, Math.max(0, (used / total) * 100));
}

export default async function SuperAdminPage() {
  await requireSuperAdmin();
  const s = await getSystemStatus();

  const mongoUsed = s.mongo.storageSizeBytes ?? s.mongo.dataSizeBytes ?? 0;
  const mongoPct = pct(mongoUsed, s.mongo.quotaBytes);

  const cloudPct =
    s.cloudinary.creditsUsedPercent ??
    pct(s.cloudinary.storageUsedBytes, s.cloudinary.storageLimitBytes);

  return (
    <div className="min-h-screen bg-sand">
      <header className="bg-palm-dark text-sand">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-lg">🛡️</span>
            <div>
              <h1 className="font-display text-xl">Super Admin · System Monitor</h1>
              <p className="text-xs text-sand/70">
                Live checked at {s.checkedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/super-admin" className="rounded-full bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">
              ↻ Refresh
            </Link>
            <Link href="/admin" className="rounded-full border border-sand/30 px-3 py-1.5 hover:bg-white/10">
              Admin Portal
            </Link>
            <form action={superAdminLogout}>
              <button className="rounded-full border border-sand/40 px-3 py-1.5 hover:bg-white/10">Logout</button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        {/* Live Storage & Connection Status */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* MongoDB Live Status */}
          <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-palm-dark">MongoDB Live Status</h2>
                <p className="text-xs text-ink-soft">
                  Database: <b>{s.mongo.dbName ?? "—"}</b>
                  {s.mongo.latencyMs !== undefined && ` · Ping ${s.mongo.latencyMs} ms`}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  s.mongo.connected ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"
                }`}
              >
                {s.mongo.connected ? "● Connected" : "✕ Disconnected"}
              </span>
            </div>

            {s.mongo.error ? (
              <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{s.mongo.error}</p>
            ) : (
              <>
                <div className="mt-5">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">
                      Storage Used: {formatBytes(mongoUsed)} / {formatBytes(s.mongo.quotaBytes)}
                    </span>
                    <span className="font-semibold text-palm-dark">{mongoPct.toFixed(2)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-sand-2">
                    <div
                      className={`h-full rounded-full ${mongoPct > 85 ? "bg-red-600" : "bg-palm"}`}
                      style={{ width: `${Math.max(mongoPct, mongoUsed > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-ink-soft">
                    Data Size: {formatBytes(s.mongo.dataSizeBytes)} · Index Size: {formatBytes(s.mongo.indexSizeBytes)} ·
                    Documents: <b>{s.mongo.totalDocuments?.toLocaleString("en-IN")}</b>
                  </p>
                  {s.mongo.fsTotalBytes && s.mongo.fsUsedBytes && (
                    <p className="mt-1 text-xs text-ink-soft">
                      Host Disk: {formatBytes(s.mongo.fsUsedBytes)} / {formatBytes(s.mongo.fsTotalBytes)} used
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Image storage live status (Auxirem media or Cloudinary) */}
          <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-palm-dark">Image Storage Live Status</h2>
                <p className="text-xs text-ink-soft">
                  Storage: <b>{s.cloudinary.cloudName ?? "Not configured"}</b>
                  {s.cloudinary.plan && ` · Plan: ${s.cloudinary.plan}`}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  s.cloudinary.connected
                    ? "bg-green-100 text-green-900"
                    : s.cloudinary.configured
                      ? "bg-red-100 text-red-900"
                      : "bg-amber-100 text-amber-900"
                }`}
              >
                {s.cloudinary.connected
                  ? "● Connected"
                  : s.cloudinary.configured
                    ? "✕ Error"
                    : "Not Configured"}
              </span>
            </div>

            {s.cloudinary.error ? (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{s.cloudinary.error}</p>
            ) : (
              <div className="mt-5 space-y-3">
                <div>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">
                      Storage: {formatBytes(s.cloudinary.storageUsedBytes)}
                      {s.cloudinary.storageLimitBytes ? ` / ${formatBytes(s.cloudinary.storageLimitBytes)}` : ""}
                    </span>
                    <span className="font-semibold text-palm-dark">{cloudPct.toFixed(2)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-sand-2">
                    <div
                      className={`h-full rounded-full ${cloudPct > 85 ? "bg-red-600" : "bg-laterite"}`}
                      style={{ width: `${Math.max(cloudPct, (s.cloudinary.storageUsedBytes ?? 0) > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs text-ink-soft sm:grid-cols-3">
                  <div className="rounded-xl bg-sand/70 p-2.5">
                    <p>Resources</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {s.cloudinary.resourcesCount?.toLocaleString("en-IN") ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sand/70 p-2.5">
                    <p>Bandwidth</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {formatBytes(s.cloudinary.bandwidthUsedBytes)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sand/70 p-2.5">
                    <p>Credits Used</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {s.cloudinary.creditsUsed !== undefined
                        ? `${s.cloudinary.creditsUsed}${s.cloudinary.creditsLimit ? ` / ${s.cloudinary.creditsLimit}` : ""}`
                        : "—"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* All Models / Collections */}
        <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
          <h2 className="text-xl font-semibold text-palm-dark">All Database Models (MongoDB Collections)</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  <th className="py-2 pr-4">Model</th>
                  <th className="py-2 pr-4">Collection</th>
                  <th className="py-2 pr-4">Documents</th>
                  <th className="py-2 text-right">Data Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {s.mongo.models.map((m) => (
                  <tr key={m.collection}>
                    <td className="py-2.5 pr-4 font-semibold text-palm-dark">{m.model}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-ink-soft">{m.collection}</td>
                    <td className="py-2.5 pr-4 font-semibold">{m.documents.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 text-right text-ink-soft">{formatBytes(m.sizeBytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Gateways Status */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase text-ink-soft">Razorpay Gateway</p>
            <p className={`mt-2 text-lg font-semibold ${s.gateways.razorpay ? "text-green-800" : "text-amber-800"}`}>
              {s.gateways.razorpay ? "● Active" : "○ Not Configured"}
            </p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase text-ink-soft">SMTP Email Gateway</p>
            <p className={`mt-2 text-lg font-semibold ${s.gateways.smtp ? "text-green-800" : "text-amber-800"}`}>
              {s.gateways.smtp ? "● Active" : "○ Not Configured"}
            </p>
          </div>
          <div className="rounded-2xl bg-card p-5 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase text-ink-soft">Notification Emails</p>
            <p className="mt-2 truncate text-sm font-semibold text-ink">Admin: {s.gateways.adminEmail}</p>
            <p className="truncate text-xs text-ink-soft">Owner: {s.gateways.ownerEmail ?? "—"}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
