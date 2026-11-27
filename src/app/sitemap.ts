import type { MetadataRoute } from "next";

import { SITE } from "@/lib/config/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE.url}/`, changeFrequency: "monthly", priority: 1 },
    ...["privacy", "terms", "support"].map((path) => ({
      url: `${SITE.url}/${path}`,
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
  ];
}
