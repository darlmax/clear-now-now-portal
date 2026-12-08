import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/links";

/** Lets phones and computers install the portal as an app (home-screen icon, full screen). */
export default function manifest(): MetadataRoute.Manifest {
  const b = BASE_PATH;
  return {
    id: `${b}/`,
    name: "Clear Now Now",
    short_name: "Clear Now Now",
    description: "Ship, clear and deliver your cars and cargo to Nigeria. Instant quotes, every stage tracked, payments with receipts.",
    start_url: `${b}/dashboard?source=app`,
    scope: `${b}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#0A1F3D",
    theme_color: "#0A1F3D",
    categories: ["business", "productivity", "travel"],
    icons: [
      { src: `${b}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${b}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${b}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Get a quote", url: `${b}/quote`, icons: [{ src: `${b}/icon-192.png`, sizes: "192x192" }] },
      { name: "My shipments", url: `${b}/dashboard`, icons: [{ src: `${b}/icon-192.png`, sizes: "192x192" }] },
    ],
  };
}
