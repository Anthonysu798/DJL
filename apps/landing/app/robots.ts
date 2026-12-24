import type { MetadataRoute } from "next";
import { SITE_URL } from "./remote/content";

// Search and answer engines are welcome on every page; the API and download redirects are not pages.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/download/", "/robot-lab"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
