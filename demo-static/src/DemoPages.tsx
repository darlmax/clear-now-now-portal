import { useState } from "react";
import { requireUser } from "./shims/auth";
import { db } from "./shims/db";
import { readFiles } from "./shims/storage";
import { RedirectSignal, notFound } from "./shims/router";
import { settlePayment } from "./shims/actions-shipment";
import { getShipmentFor } from "@/lib/portal";
import { ngn, date } from "@/lib/format";
import Link from "./shims/next-link";
import type { Payment, Shipment } from "@/lib/types";

type Props = { params: Promise<Record<string, string>> };

/* ---------- demo checkout (stands in for Paystack) ---------- */

function Checkout({ p, s, email }: { p: Payment; s: Shipment; email: string }) {
  const [method, setMethod] = useState("card");
  const [busy, setBusy] = useState(false);
  async function pay() {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 1200));
    const fd = new FormData();
    fd.set("payment_id", p.id);
    try {
      await settlePayment(fd);
    } catch (e) {
      if (!(e instanceof RedirectSignal)) throw e;
    }
  }
  const methods: [string, string, string][] = [
    ["card", "Card", "Visa, Mastercard, Verve"],
    ["transfer", "Bank transfer", "Pay to a one-time account"],
    ["ussd", "USSD", "Dial a code from your bank"],
  ];
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="card overflow-hidden">
        <div className="bg-mist px-5 py-4">
          <p className="label-muted">Demo checkout · no real money moves</p>
          <p className="mt-1 text-sm text-ink-2">
            {s.ref} · {s.vehicle.year} {s.vehicle.make} {s.vehicle.model}
          </p>
          <p className="mt-2 font-bold">
            Payment {p.pay_stage}: {p.label}
          </p>
          <p className="mt-1 text-3xl font-extrabold">{ngn(p.amount_ngn)}</p>
          <p className="text-xs text-ink-2">
            Due {date(p.due_at)} · receipt to {email}
          </p>
        </div>
        <div className="flex flex-col gap-2 p-5">
          {methods.map(([v, l, sub]) => (
            <label key={v} className={`cursor-pointer rounded-xl border px-3 py-2.5 text-sm ${method === v ? "border-green bg-green/5 ring-2 ring-green/30" : "border-line"}`}>
              <input type="radio" className="sr-only" checked={method === v} onChange={() => setMethod(v)} />
              <span className="block font-bold">{l}</span>
              <span className="block text-xs text-ink-2">{sub}</span>
            </label>
          ))}
          <button className="btn-primary mt-3" onClick={pay} disabled={busy}>
            {busy ? "Confirming payment…" : `Pay ${ngn(p.amount_ngn)}`}
          </button>
          <Link href={`/shipments/${s.id}`} className="btn-ghost">
            Cancel
          </Link>
          <p className="mt-1 text-center text-xs text-ink-2">In the live portal this step opens Paystack.</p>
        </div>
      </div>
    </div>
  );
}

export async function PayPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/pay/${id}`);
  const p = await db.get("payments", { id });
  if (!p) notFound();
  const s = await getShipmentFor(user, p!.shipment_id);
  if (!s) notFound();
  if (p!.status === "paid")
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <h1 className="text-2xl font-extrabold">This bill is already paid</h1>
        <Link href={`/shipments/${s!.id}`} className="btn-navy mt-6">
          Back to my car
        </Link>
      </div>
    );
  return <Checkout p={p!} s={s!} email={user.email} />;
}

/* ---------- stored proof and documents ---------- */

export async function FilePage({ params }: Props) {
  const { key } = await params;
  const user = await requireUser(`/files/${key}`);
  const parts = key.split("/");
  let body;
  if (parts[0] === "seed") {
    body = (
      <div className="mx-auto aspect-[4/5] max-w-md rounded-xl border border-line bg-white p-8 shadow-sm">
        <div className="grid h-full place-items-center rounded-lg bg-mist text-center">
          <div>
            <p className="text-2xl font-extrabold">Sample proof</p>
            <p className="mt-2 text-ink-2">{parts.slice(1).join("/")}</p>
          </div>
        </div>
      </div>
    );
  } else {
    if (parts[0] !== "shipments") notFound();
    const s = await db.get("shipments", { id: parts[1] });
    if (!s || (user.role !== "admin" && s.user_id !== user.id)) notFound();
    const f = readFiles()[key];
    if (!f) notFound();
    body = !f.data ? (
      <p className="card p-6 text-center text-ink-2">
        <b className="text-navy">{f.name}</b> was recorded. It is too large to keep in this browser demo, so only its name is stored.
      </p>
    ) : f.type.startsWith("image/") ? (
      <img src={f.data} alt={f.name} className="mx-auto max-h-[80vh] rounded-xl border border-line" />
    ) : (
      <iframe src={f.data} title={f.name} className="h-[80vh] w-full rounded-xl border border-line" />
    );
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <p className="label-muted mb-4">{decodeURIComponent(parts[parts.length - 1])}</p>
      {body}
    </div>
  );
}
