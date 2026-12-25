import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { VisitReporter } from "./VisitReporter";
import "./globals.css";

// The document's base face (body in globals.css), seen outside the marketing pages: the 404 page
// and /robot-lab. The marketing pages set their own faces (home/fonts.ts).
//
// Chinese stays on the system stack (see body in globals.css). No family in next/font/google offers a
// chinese-simplified subset, and self-hosting one costs megabytes for a script every target OS already
// ships a good face for.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DJL - the agent that wakes on your machine",
  description:
    "DJL is a local-first, bilingual agent command center. Route every task between local and online runtimes, watch each tool run, and approve every change before it lands.",
};

export const viewport: Viewport = {
  themeColor: "#213183",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The font variable goes on <html>, not <body>: custom properties only inherit downwards, and
    // anything that reads it at :root would otherwise get the guaranteed-invalid value.
    <html lang="en" className={inter.variable}>
      <head>
        {/* Always open at the top (hero) on reload. Runs before hydration so it
            beats the browser's default scroll-position restoration. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "if('scrollRestoration' in history){history.scrollRestoration='manual';}",
          }}
        />
      </head>
      <body>
        <VisitReporter />
        {children}
      </body>
    </html>
  );
}
