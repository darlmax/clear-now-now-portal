import { DocPage } from "@/components/DocPage";
import { getConfig } from "@/lib/settings";

export const metadata = { title: "Refunds and cancellation" };

export default async function RefundsPage() {
  const p = await getConfig("policies");
  return (
    <DocPage kicker="Policy" title="Refunds and cancellation" draft>
      <h2>Cancellation</h2>
      <p>{p.cancellation}</p>
      <h2>Refunds</h2>
      <p>{p.refund}</p>
      <h2>Savings on real costs</h2>
      <p>{p.savings}</p>
      <h2>Extra charges</h2>
      <p>{p.extra_charges}</p>
      <h2>Exchange rate after the hold date</h2>
      <p>{p.fx_after_hold}</p>
    </DocPage>
  );
}
