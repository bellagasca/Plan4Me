import type { MetadataRoute } from "next";

const SITE = "https://plan4-me.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/signup", "/privacy", "/terms"],
      // Personal pages and the API are never indexed.
      disallow: ["/dashboard", "/calendar", "/tasks", "/assistant", "/settings", "/update-password", "/api/", "/auth/"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
