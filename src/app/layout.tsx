import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { SlotProvider } from "@/context/slot-context";
import { AppShell } from "@/components/layout/app-shell";
import { PwaRegister } from "@/components/layout/pwa-register";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "OSM Tactical Hub",
  description:
    "Ferramenta tática pessoal para Online Soccer Manager: gestão de slots, contra-táticas, mercado e treinos.",
  applicationName: "OSM Tactical Hub",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OSM Tactical Hub",
  },
};

export const viewport: Viewport = {
  themeColor: "#062338",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt"
      className={`dark ${barlow.variable} ${barlowCondensed.variable}`}
    >
      <body className="min-h-screen bg-[#051828] font-sans text-slate-100 antialiased">
        <SlotProvider>
          <PwaRegister />
          <AppShell>{children}</AppShell>
        </SlotProvider>
      </body>
    </html>
  );
}
