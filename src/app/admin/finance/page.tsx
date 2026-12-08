import { can } from "@/lib/roles";
import Link from "next/link";
import { requirePerm } from "@/lib/auth";
import { financeBook } from "@/lib/finance";
import { date, ngn } from "@/lib/format";
import { isStaff } from "@/lib/roles";
import { ALL_SERVICES, SERVICE_LABEL } from "@/lib/stages";

export const metadata = { title: "Staff · Finance" };

type SP = { from?: string; to?: string; service?: string; staff?: string; q?: string };

function Tile({ label, value, note, tone = "" }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-white p-4 ${tone}`}>
      <p className="text-xs font-bold tracking-wide text-ink-2 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {note && <p className="mt-0.5 text-xs text-ink-2">{note}</p>}
    </div>
  );
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requirePerm("finance.view", "/admin/finance");
  const { files, totals: t, profiles } = await financeBook(sp);
  const staff = profiles.filter((p) => isStaff(p.role));
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Finance</h1>
          <p className="mt-1 max-w-3xl text-ink-2">
            Client money, supplier costs and our fee are kept apart. Duty, freight and port charges pass through to third parties and never count as our income. Savings owed back
            to clients are not profit.
          </p>
        </div>
        {can(me.role, "finance.export") && (
          <div className="flex gap-2">
            <a href={`/admin/finance/export?kind=transactions${qs ? `&${qs}` : ""}`} className="btn-ghost !py-2 text-sm">
              Transactions CSV
            </a>
            <a href={`/admin/finance/export?kind=reconciliation${qs ? `&${qs}` : ""}`} className="btn-ghost !py-2 text-sm">
              Reconciliation CSV
            </a>
          </div>
        )}
      </div>

      <form className="card mt-5 grid gap-2 p-4 sm:grid-cols-3 lg:grid-cols-[auto_auto_1fr_1fr_1fr_auto]">
        <input name="from" type="date" defaultValue={sp.from} className="input" aria-label="Files opened from" />
        <input name="to" type="date" defaultValue={sp.to} className="input" aria-label="Files opened to" />
        <select name="service" defaultValue={sp.service ?? ""} className="input">
          <option value="">All services</option>
          {ALL_SERVICES.map((s) => (
            <option key={s} value={s}>
              {SERVICE_LABEL[s]}
            </option>
          ))}
        </select>
        <select name="staff" defaultValue={sp.staff ?? ""} className="input">
          <option value="">Any file owner</option>
          {staff.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={sp.q} className="input" placeholder="File ref or client" />
        <button className="btn-navy !py-2.5">Filter</button>
      </form>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Files" value={String(t.count)} note={`${t.open} open, ${t.settledCount} fully costed`} />
        <Tile label="Funds received" value={ngn(t.received)} note={`${ngn(t.refunded)} refunded`} />
        <Tile label="Outstanding from clients" value={ngn(t.outstanding)} tone={t.outstanding ? "!bg-amber/10" : ""} />
        <Tile label="Client funds held" value={ngn(t.clientFundsHeld)} note="Received, not yet paid out or earned" />
        <Tile label="Owed to suppliers" value={ngn(t.supplierOwed)} note={`${ngn(t.supplierPaid)} paid so far`} tone={t.supplierOwed ? "!bg-amber/10" : ""} />
        <Tile label="Direct costs (approved)" value={ngn(t.directCosts)} note="Duty, freight, port, delivery" />
        <Tile label="Our fees earned" value={ngn(t.feeEarned)} note="Fee share of paid bills" tone="!bg-green/10" />
        <Tile label="Refunds waiting" value={ngn(t.refundsOpen)} note={`${ngn(t.owedToClients)} savings owed on settled files`} />
        <Tile label="Estimated margin" value={ngn(t.estimatedMargin)} note="Our fee on all files in view" />
        <Tile label="Realised margin" value={ngn(t.realizedMargin)} note="Fully costed files only" tone="!bg-green/10" />
        <Tile label="FX buffer in quotes" value={ngn(t.fxBuffer)} note="Customer vs supplier rate on US$ lines" />
      </div>

      <h2 className="mt-8 text-xl font-extrabold">By file</h2>
      <ul className="mt-3 flex flex-col gap-3 md:hidden">
        {files.map(({ s, client, L }) => (
          <li key={s.id} className="card p-4 text-sm">
            <Link href={`/admin/shipments/${s.id}`} className="font-extrabold text-sea">
              {s.ref}
            </Link>{" "}
            <span className="text-ink-2">{client?.full_name}</span>
            <dl className="mt-2 grid grid-cols-2 gap-1">
              <dt className="text-ink-2">Received</dt>
              <dd className="text-right font-bold">{ngn(L.received)}</dd>
              <dt className="text-ink-2">Outstanding</dt>
              <dd className="text-right font-bold">{ngn(L.outstanding)}</dd>
              <dt className="text-ink-2">Supplier owed</dt>
              <dd className="text-right font-bold">{ngn(L.supplierOwed)}</dd>
              <dt className="text-ink-2">Fee earned</dt>
              <dd className="text-right font-bold">{ngn(L.feeEarned)}</dd>
              <dt className="text-ink-2">Realised</dt>
              <dd className="text-right font-bold">{L.realizedMargin == null ? "Not settled" : ngn(L.realizedMargin)}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="card mt-3 hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-mist text-left text-xs text-ink-2">
            <tr>
              <th className="px-3 py-2.5">File</th>
              <th className="px-3 py-2.5 text-right">Billed</th>
              <th className="px-3 py-2.5 text-right">Received</th>
              <th className="px-3 py-2.5 text-right">Outstanding</th>
              <th className="px-3 py-2.5 text-right">Third-party quoted</th>
              <th className="px-3 py-2.5 text-right">Actual</th>
              <th className="px-3 py-2.5 text-right">Supplier owed</th>
              <th className="px-3 py-2.5 text-right">Fee earned</th>
              <th className="px-3 py-2.5 text-right">Client balance</th>
              <th className="px-3 py-2.5 text-right">Realised</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {files.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-ink-2">
                  No files match.
                </td>
              </tr>
            )}
            {files.map(({ s, client, L }) => (
              <tr key={s.id}>
                <td className="px-3 py-2.5">
                  <Link href={`/admin/shipments/${s.id}`} className="font-bold text-sea underline">
                    {s.ref}
                  </Link>
                  <p className="text-xs text-ink-2">
                    {client?.full_name} · {date(s.created_at)}
                  </p>
                </td>
                <td className="px-3 py-2.5 text-right">{ngn(L.billed)}</td>
                <td className="px-3 py-2.5 text-right">{ngn(L.received)}</td>
                <td className="px-3 py-2.5 text-right">{L.outstanding ? ngn(L.outstanding) : "–"}</td>
                <td className="px-3 py-2.5 text-right">{ngn(L.passQuoted)}</td>
                <td className="px-3 py-2.5 text-right">{ngn(L.passActual)}</td>
                <td className="px-3 py-2.5 text-right">{L.supplierOwed ? ngn(L.supplierOwed) : "–"}</td>
                <td className="px-3 py-2.5 text-right">{ngn(L.feeEarned)}</td>
                <td className={`px-3 py-2.5 text-right ${(L.clientBalance ?? 0) > 0 ? "font-bold text-green" : ""}`}>{L.clientBalance == null ? "–" : ngn(L.clientBalance)}</td>
                <td className="px-3 py-2.5 text-right font-bold">{L.realizedMargin == null ? "–" : ngn(L.realizedMargin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-2">
        Client balance above zero means money is owed back to the client (savings or overpayment). Realised margin shows only when every third-party line has an approved real cost.
      </p>
    </div>
  );
}
