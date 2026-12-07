import { AnalyticsBody, type SP } from "@/components/AnalyticsBody";

export const metadata = { title: "Staff · Analytics" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<SP> }) {
  return <AnalyticsBody sp={await searchParams} />;
}
