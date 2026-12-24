import type { Metadata } from "next";
import type { Locale } from "../content";
import { SITE_URL, SOURCE_URL, remoteContent } from "./content";

const PATHS: Record<Locale, string> = { zh: "/remote", en: "/en/remote" };

export function remoteMetadata(locale: Locale): Metadata {
  const { meta } = remoteContent[locale];
  const image = { url: `/remote/og-${locale}.jpg`, width: 1200, height: 630, alt: meta.ogAlt };
  return {
    metadataBase: new URL(SITE_URL),
    title: meta.title,
    description: meta.description,
    applicationName: "DJL Remote",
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
export function remoteJsonLd(locale: Locale) {
  const t = remoteContent[locale];
  const url = `${SITE_URL}${PATHS[locale]}`;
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
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: t.meta.title,
        description: t.meta.description,
        inLanguage: t.htmlLang,
        about: { "@id": `${url}#app` },
        publisher: { "@id": organization["@id"] },
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: `${SITE_URL}/remote/og-${locale}.jpg`,
        },
      },
      {
        "@type": "MobileApplication",
        "@id": `${url}#app`,
        name: "DJL Remote",
        description: t.facts.summary,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "iOS, Android",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        license: `${SOURCE_URL}/blob/main/LICENSE`,
        screenshot: ["group", "buddies", "dark"].map(
          (name) => `${SITE_URL}/remote/screens/${locale}-${name}.webp`,
        ),
        featureList: t.tour.steps.map((step) => step.title),
        author: { "@id": organization["@id"] },
      },
      {
        "@type": "HowTo",
        name: t.setup.title,
        step: t.setup.steps.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.title,
          text: step.body,
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: t.faq.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "DJL",
            item: locale === "en" ? `${SITE_URL}/en` : SITE_URL,
          },
          { "@type": "ListItem", position: 2, name: "DJL Remote", item: url },
        ],
      },
    ],
  };
}
