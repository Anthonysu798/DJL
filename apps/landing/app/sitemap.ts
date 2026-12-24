import type { MetadataRoute } from "next";
import { SITE_URL } from "./remote/content";

// Every public page in both languages: Chinese at the bare path, English under /en.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/remote", "/docs", "/changelog"].flatMap((path) => {
    const zh = `${SITE_URL}${path === "/" ? "" : path}`;
    const en = `${SITE_URL}/en${path === "/" ? "" : path}`;
    const languages = { "zh-CN": zh, en, "x-default": en };
    return [zh, en].map((url) => ({ url, alternates: { languages } }));
  });
}
