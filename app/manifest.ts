import type { MetadataRoute } from "next";
import { site } from "@/src/content/siteContent";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} · Instant event reels in Pune`,
    short_name: site.name,
    description: "Finished event reels within 10 to 15 minutes, shot, edited and posted on site.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
