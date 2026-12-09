const ngnFmt = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const ngn = (n: number) => ngnFmt.format(Math.round(n || 0));
export const usd = (n: number) => usdFmt.format(Math.round(n || 0));
/** Short millions form used on cards, e.g. ₦8.05m */
export const ngnShort = (n: number) =>
  Math.abs(n) >= 1_000_000 ? `₦${(n / 1_000_000).toFixed(2)}m` : Math.abs(n) >= 1000 ? `₦${Math.round(n / 1000)}k` : ngn(n);

export const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "";
export const dateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })
    : "";

export function daysBetween(a: string | Date, b: string | Date) {
  return Math.floor((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}
export const nowMs = () => Date.now();
