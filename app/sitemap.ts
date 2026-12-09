import type { MetadataRoute } from "next";
import { site, work } from "@/src/content/siteContent";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    ...work.map((w) => ({
      url: `${site.url}/case-studies/${w.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
