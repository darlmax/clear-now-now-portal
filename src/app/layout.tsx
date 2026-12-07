import type { Metadata, Viewport } from "next";
import { Archivo, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import { InstallApp } from "@/components/InstallApp";
import { Logo } from "@/components/Logo";
import { SiteChrome } from "@/components/SiteChrome";
import { BASE_PATH } from "@/lib/links";
import { getUser } from "@/lib/auth";
import { DEMO_MODE, IS_PRODUCTION, PAYSTACK_SECRET_KEY, PAYSTACK_TEST } from "@/lib/config";
import { isStaff } from "@/lib/roles";
import { getConfig, supportContact, TBC } from "@/lib/settings";
import { pagesText } from "@/lib/wording";
import { logoutAction } from "./actions/auth";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "700", "800"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], style: ["italic"], weight: ["500", "800"] });

export const metadata: Metadata = {
  title: { default: "Clear Now Now · Ship, clear and deliver your cars and cargo to Nigeria", template: "%s · Clear Now Now" },
  description: "Ship your vehicle or cargo to Nigeria, clear it through Nigeria Customs and get it delivered to your door. Instant quote, every stage tracked.",
  applicationName: "Clear Now Now",
  appleWebApp: { capable: true, title: "Clear Now Now", statusBarStyle: "black" },
  icons: { apple: `${BASE_PATH}/apple-touch-icon.png` },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#0A1F3D", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, company, sc, pt] = await Promise.all([getUser(), getConfig("company"), supportContact(), pagesText()]);
  return (
    <html lang="en" className={`${jakarta.variable} ${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <noscript>
          <style>{".cnn-reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        {(DEMO_MODE || !PAYSTACK_SECRET_KEY || PAYSTACK_TEST) && !IS_PRODUCTION && (
          <div className="bg-amber print:hidden px-4 py-1.5 text-center text-xs font-bold text-navy">
            {DEMO_MODE
              ? "Demo mode: data is kept in a local file and payments are simulated."
              : PAYSTACK_TEST
                ? "Test site: payments use Paystack test mode, no real money moves."
                : "Test site: payments are simulated until Paystack is connected."}
          </div>
        )}
        <SiteChrome>
        <header className="sticky top-0 z-30 border-b border-white/10 bg-navy text-white print:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" aria-label="Clear Now Now home">
              <Logo dark size={30} textClass={user ? "hidden min-[480px]:flex" : "flex"} />
            </Link>
            <nav className="ml-auto flex items-center gap-1 text-sm font-semibold whitespace-nowrap sm:gap-3">
              <Link href="/how-it-works" className="hidden rounded-lg px-3 py-2 hover:bg-white/10 md:block">
                How it works
              </Link>
              <Link href="/quote" className="hidden rounded-lg px-3 py-2 hover:bg-white/10 sm:block">
                Instant quote
              </Link>
              {user ? (
                <>
                  {isStaff(user.role) && (
                    <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-white/10">
                      Admin
                    </Link>
                  )}
                  <Link href="/dashboard" className="rounded-lg px-3 py-2 hover:bg-white/10">
                    {pt.nav_shipments}
                  </Link>
                  <Link href="/account" className="hidden rounded-lg px-3 py-2 hover:bg-white/10 sm:block">
                    Account
                  </Link>
                  <form action={logoutAction}>
                    <button className="rounded-lg px-3 py-2 text-white/70 hover:bg-white/10 hover:text-white">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-white/10">
                    Sign in
                  </Link>
                  <Link href="/quote" className="rounded-lg bg-green px-3 py-2 hover:bg-[#00924f] sm:hidden">
                    Get a quote
                  </Link>
                  <Link href="/signup" className="hidden rounded-lg bg-green px-3 py-2 hover:bg-[#00924f] sm:block">
                    Create account
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        </SiteChrome>
        <main className="flex-1">{children}</main>
        <SiteChrome>
        <footer className="border-t border-line bg-mist print:hidden">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-ink-2 md:grid-cols-[1.3fr_1fr_1fr]">
            <div className="flex flex-col gap-2">
              <Logo size={26} />
              <p>
                {company.legal_name}
                {!company.cac_number.includes(TBC) && ` · RC ${company.cac_number}`}
              </p>
              {!company.address.includes(TBC) && <p>{company.address}</p>}
              <p>Clearing is done under the licence of {company.agent_name.includes(TBC) ? "a Customs licensed agent, named in your agreement" : `${company.agent_name} (licence ${company.agent_licence})`}. Duty, levies and VAT are set by Nigeria Customs on the PAAR.</p>
            </div>
            <nav className="flex flex-col gap-1.5" aria-label="Company">
              <Link href="/how-it-works" className="hover:text-navy">How it works</Link>
              <Link href="/services" className="hover:text-navy">Services and what&apos;s included</Link>
              <Link href="/about" className="hover:text-navy">About us</Link>
              <Link href="/cargo" className="hover:text-navy">Container cargo</Link>
              <Link href="/quote/find" className="hover:text-navy">Find a saved quote</Link>
              <Link href="/app" className="hover:text-navy">Get the app</Link>
            </nav>
            <nav className="flex flex-col gap-1.5" aria-label="Legal">
              <Link href="/terms" className="hover:text-navy">Terms of Service</Link>
              <Link href="/privacy" className="hover:text-navy">Privacy Policy</Link>
              <Link href="/refunds" className="hover:text-navy">Refunds and cancellation</Link>
              <Link href="/complaints" className="hover:text-navy">Complaints</Link>
              {sc.whatsapp && (
                <a className="font-bold text-sea underline" href={`https://wa.me/${sc.whatsapp}`} target="_blank" rel="noopener">
                  Chat with us on WhatsApp
                </a>
              )}
            </nav>
          </div>
        </footer>
        </SiteChrome>
        <SiteChrome>
          <InstallApp />
        </SiteChrome>
      </body>
    </html>
  );
}
