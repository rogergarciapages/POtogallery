import type { Metadata } from "next";
import { headers } from "next/headers";
import { DOC_PAGES, DocsShell } from "@/features/docs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Documentación técnica — docs.gitphoto.com",
  description:
    "Biblioteca técnica de gitphoto: crear, actualizar y borrar viajes con Git, especificaciones de almacenamiento AWS S3 multi-región, escalado y reducción de cuotas.",
  alternates: {
    canonical: "https://docs.gitphoto.com",
  },
};

export default async function DocsIndexPage() {
  const hdrs = await headers();
  const rawHost =
    hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    hdrs.get("host")?.trim() ||
    "";
  const isDocsSubdomain = rawHost.toLowerCase().startsWith("docs.");

  return <DocsShell page={DOC_PAGES[0]!} isDocsSubdomain={isDocsSubdomain} />;
}
