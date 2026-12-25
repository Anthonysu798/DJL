import type { Metadata } from "next";
import { content, type Locale } from "../content";
import { SITE_URL, SOURCE_URL } from "../remote/content";
import { frontCopy } from "./content";

const PATHS: Record<Locale, string> = { zh: "/", en: "/en" };

export function frontMetadata(locale: Locale): Metadata {
  const { meta } = frontCopy[locale];
  const image = { url: "/home/og.jpg", width: 1200, height: 630, alt: meta.ogAlt };
  return {
    metadataBase: new URL(SITE_URL),
    title: meta.title,
    description: meta.description,
    applicationName: "DJL",
    alternates: {
      canonical: PATHS[locale],
      languages: { "zh-CN": PATHS.zh, en: PATHS.en, "x-default": PATHS.en },
    },
    openGraph: {
      type: "website",
      siteName: "DJL",
      url: PATHS[locale],
      title: meta.title,
      description: meta.description,
      locale: locale === "en" ? "en_US" : "zh_CN",
      alternateLocale: locale === "en" ? "zh_CN" : "en_US",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: [image],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { "max-image-preview": "large", "max-snippet": -1 },
    },
  };
}

// Structured data for search engines and answer engines. It repeats what the page shows, nothing
// more: no ratings, no user counts.
export function frontJsonLd(locale: Locale) {
  const home = content[locale].home;
  const t = frontCopy[locale];
  const url = locale === "en" ? `${SITE_URL}/en` : SITE_URL;
  const organization = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#org`,
    name: "DJL",
    url: SITE_URL,
    logo: `${SITE_URL}/djl-logo.png`,
    sameAs: [SOURCE_URL],
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#site`,
        url: SITE_URL,
        name: "DJL",
        inLanguage: ["zh-CN", "en"],
        publisher: { "@id": organization["@id"] },
      },
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: t.meta.title,
        description: t.meta.description,
        inLanguage: content[locale].htmlLang,
        isPartOf: { "@id": `${SITE_URL}/#site` },
        about: { "@id": `${SITE_URL}/#app` },
        primaryImageOfPage: { "@type": "ImageObject", url: `${SITE_URL}/home/og.jpg` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        name: "DJL",
        description: t.meta.summary,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "macOS 13 or later, Windows (x64)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        license: `${SOURCE_URL}/blob/main/LICENSE`,
        downloadUrl: `${SOURCE_URL}/releases/latest`,
        screenshot: `${SITE_URL}/home/hero.webp`,
        featureList: [
          home.agents.title,
          home.accounts.title,
          home.groups.title,
          home.mission.title,
          home.phone.title,
          home.grid.skills.title,
          home.grid.local.title,
        ],
        author: { "@id": organization["@id"] },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: home.faq.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}
