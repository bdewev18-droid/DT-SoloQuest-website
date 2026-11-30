import type { Metadata } from "next";
import { Cinzel, Inter } from "next/font/google";
import "./globals.css";
import "./effects.css";
import { ScrollReveal } from "./components/ScrollReveal";
import { AuthProvider } from "./components/AuthProvider";
import { ContentManager, SiteSettings } from "./components/ContentManager";
import { SiteFooter } from "./components/SiteFooter";
import { LanguageProvider } from "./components/LanguageProvider";

const display = Cinzel({ variable: "--font-display", subsets: ["latin"] });
const body = Inter({ variable: "--font-body", subsets: ["latin"] });

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const siteUrl = "https://bdewev18-droid.github.io/DT-SoloQuest-website";

export const metadata: Metadata = {
  title: "Dice Throne — Solo Quest",
  description: "Application compagnon solo non officielle pour Dice Throne. Modes Minion Rush et Boss Battle avec automatisation des combats.",
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: "Dice Throne — Solo Quest",
    description: "Application compagnon solo non officielle pour Dice Throne. Modes Minion Rush et Boss Battle avec automatisation des combats.",
    url: `${siteUrl}/`,
    siteName: "Dice Throne Solo Quest",
    images: [
      {
        url: `${siteUrl}/og.png`,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Dice Throne Solo Quest — Application Compagnon Solo",
      },
    ],
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dice Throne — Solo Quest",
    description: "Application compagnon solo non officielle pour Dice Throne. Modes Minion Rush et Boss Battle.",
    images: [`${siteUrl}/og.png`],
  },
  icons: {
    icon: `${basePath}/app_icon.png`,
    shortcut: `${basePath}/app_icon.png`
  },
  robots: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable}`}>
        <LanguageProvider>
          <AuthProvider>
            {children}
            <SiteSettings />
            <ContentManager />
            <ScrollReveal />
            <SiteFooter />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
