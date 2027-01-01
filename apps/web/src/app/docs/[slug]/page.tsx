import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { DOC_PAGES, DocsShell, getDocPageBySlug } from "@/features/docs";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return DOC_PAGES.filter((p) => p.slug !== "inicio").map((page) => ({
    slug: page.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = getDocPageBySlug(slug);
  if (!page) {
    return { title: "Documentación — docs.gitphoto.com" };
  }
  return {
    title: `${page.title} — docs.gitphoto.com`,
    description: page.subtitle,
    alternates: {
      canonical: `https://docs.gitphoto.com/${page.slug}`,
    },
  };
}

export default async function DocArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = getDocPageBySlug(slug);
  if (!page) {
    notFound();
  }

  const hdrs = await headers();
  const rawHost =
    hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    hdrs.get("host")?.trim() ||
    "";
  const isDocsSubdomain = rawHost.toLowerCase().startsWith("docs.");

  return <DocsShell page={page} isDocsSubdomain={isDocsSubdomain} />;
}
