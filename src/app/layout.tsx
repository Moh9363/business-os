import type { Metadata, Viewport } from "next";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import "./globals.css";

export const metadata: Metadata = {
  title: "Business OS — Votre propre boutique en ligne",
  description:
    "Plateforme SaaS de boutiques indépendantes : catalogue, commandes, paiements et livraison à vous, avec un catalogue central de découverte en publication volontaire. Accra d'abord, prête pour l'international.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15803d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
