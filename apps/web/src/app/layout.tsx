import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "POtoalbum — Tus recuerdos, sin ruido",
  description:
    "Álbum de fotos digital modular con experiencia serena en móvil y escritorio, validación estricta y trazabilidad real bajo demanda.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9f6",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="font-sans selection:bg-stone-900 selection:text-stone-50">
        {children}
      </body>
    </html>
  );
}
