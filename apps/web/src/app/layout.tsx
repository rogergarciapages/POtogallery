import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://gitphoto.com"),
  title: "gitphoto — Tus recuerdos, sin ruido",
  description:
    "Álbum de fotos digital modular con experiencia serena en móvil y escritorio, validación estricta y trazabilidad real bajo demanda.",
  openGraph: {
    siteName: "gitphoto",
    url: "https://gitphoto.com",
    title: "gitphoto — Tus recuerdos, sin ruido",
    description:
      "Guarda, organiza y comparte tus fotografías y viajes sin ruido ni anuncios en gitphoto.com.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

// Minimal synchronous FOUC-prevention script placed immediately after <meta name="color-scheme">
const APPEARANCE_INIT_SCRIPT = `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s;}var d=localStorage.getItem("gitphoto-mood");var ok={"energy-orange":1,"cloud-dancer":1,"monochrome-gallery":1,"forest-ivory-gold":1,"royal-navy-gold":1,"pink-teal-cream":1,"obsidian-electric-teal":1,"warm-sand-charcoal":1};if(d&&ok[d]){document.documentElement.setAttribute("data-mood",d);}else if(d){localStorage.removeItem("gitphoto-mood");}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..700;1,6..96,400..700&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap"
        />
      </head>
      <body className="font-sans selection:bg-stone-900 selection:text-stone-50">
        {children}
      </body>
    </html>
  );
}
