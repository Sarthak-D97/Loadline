import type { Metadata } from "next";
import { Sofia_Sans, Sofia_Sans_Semi_Condensed } from "next/font/google";
import { HoverTip } from "@/components/motion";
import "./globals.css";

const sofia = Sofia_Sans({ subsets: ["latin"], variable: "--font-sofia", display: "swap" });
const sofiaCond = Sofia_Sans_Semi_Condensed({ subsets: ["latin"], variable: "--font-sofia-cond", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Loadline", template: "%s · Loadline" },
  description: "See every person's real capacity against everything committed to them, before work is assigned.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sofia.variable} ${sofiaCond.variable}`}>
      <body className="min-h-dvh">
        {children}
        {/* One tooltip for every [data-tip], in the app and on the public pages. */}
        <HoverTip />
      </body>
    </html>
  );
}
