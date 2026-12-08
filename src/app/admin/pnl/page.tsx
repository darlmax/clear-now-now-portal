import { redirect } from "next/navigation";

/** Old address: Profit & Loss now lives under Finance. */
export default function OldPnl() {
  redirect("/admin/finance/pnl");
}
