import { Geist, Geist_Mono } from "next/font/google";

// One family for the whole home page, the way product sites keep it: Geist for every heading and
// paragraph, Geist Mono only where code or a command appears. Chinese uses the system stack in
// home.css, which every target OS already ships.
export const homeSans = Geist({
  subsets: ["latin"],
  variable: "--font-home-sans",
  display: "swap",
});

export const homeMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-home-mono",
  display: "swap",
  preload: false,
});

export const homeFontVariables = `${homeSans.variable} ${homeMono.variable}`;
