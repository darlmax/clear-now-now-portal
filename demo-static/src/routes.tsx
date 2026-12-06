import type { ReactNode } from "react";
import Home from "@/app/page";
import QuotePage from "@/app/quote/page";
import SavedQuote from "@/app/quote/[ref]/page";
import BookPage from "@/app/book/[ref]/page";
import Dashboard from "@/app/dashboard/page";
import ShipmentPage from "@/app/shipments/[id]/page";
import LoginPage from "@/app/login/page";
import SignupPage from "@/app/signup/page";
import AdminLayout from "@/app/admin/layout";
import AdminHome from "@/app/admin/page";
import RatesPage from "@/app/admin/rates/page";
import AdminShipment from "@/app/admin/shipments/[id]/page";
import { FilePage, PayPage } from "./DemoPages";

type P = Record<string, string>;
type Page = (props: { params: Promise<P>; searchParams: Promise<P> }) => ReactNode | Promise<ReactNode>;
export type Route = { re: RegExp; title?: string; load: (params: P, search: P) => Promise<ReactNode> };

const page = (re: RegExp, title: string | undefined, C: Page, admin = false): Route => ({
  re,
  title,
  load: async (params, search) => {
    const el = await C({ params: Promise.resolve(params), searchParams: Promise.resolve(search) });
    return admin ? AdminLayout({ children: el }) : el;
  },
});

export const ROUTES: Route[] = [
  page(/^\/$/, undefined, Home as Page),
  page(/^\/quote$/, "Instant quote", QuotePage as Page),
  page(/^\/quote\/(?<ref>[^/]+)$/, "Saved quote", SavedQuote as Page),
  page(/^\/book\/(?<ref>[^/]+)$/, "Book your quote", BookPage as Page),
  page(/^\/dashboard$/, "My cars", Dashboard as Page),
  page(/^\/shipments\/(?<id>[^/]+)$/, "Track my car", ShipmentPage as Page),
  page(/^\/login$/, "Sign in", LoginPage as Page),
  page(/^\/signup$/, "Create account", SignupPage as Page),
  page(/^\/admin$/, "Admin · Shipments", AdminHome as Page, true),
  page(/^\/admin\/rates$/, "Admin · Quote rates", RatesPage as Page, true),
  page(/^\/admin\/shipments\/(?<id>[^/]+)$/, "Admin · Shipment", AdminShipment as Page, true),
  page(/^\/pay\/(?<id>[^/]+)$/, "Pay", PayPage as Page),
  page(/^\/files\/(?<key>.+)$/, "Document", FilePage as Page),
];
