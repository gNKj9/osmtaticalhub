import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SlotProvider } from "@/context/slot-context";
import { AppShell } from "@/components/layout/app-shell";
import { PwaRegister } from "@/components/layout/pwa-register";

export const metadata: Metadata = {
  title: "OSM Tactical Hub",
  description:
    "Ferramenta tática pessoal para Online Soccer Manager: gestão de slots e motor dinâmico de contra-táticas.",
  applicationName: "OSM Tactical Hub",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OSM Tactical Hub",
  },
};

export const viewport: Viewport = {
  themeColor: "#090D12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt" className="dark">
      <body className="min-h-screen bg-[#090D12] text-slate-100 antialiased">
        <SlotProvider>
          <PwaRegister />
          <AppShell>{children}</AppShell>
        </SlotProvider>
      </body>
    </html>
  );
}
