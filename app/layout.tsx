import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "PokéVinted — Générateur d'annonces Pokémon pour Vinted",
  description:
    "Importez vos photos de cartes Pokémon par lot, identifiez automatiquement la carte, la série et le bloc avec Gemini, et copiez vos annonces Vinted en un clic.",
};

export const viewport: Viewport = {
  themeColor: "#090b0f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#090b0f] text-[#eef2f6] font-sans selection:bg-teal-500/30 selection:text-teal-100">
        {children}
      </body>
    </html>
  );
}
