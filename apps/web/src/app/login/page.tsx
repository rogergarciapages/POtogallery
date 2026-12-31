import { AuthForm } from "@/features/auth/AuthForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acceso — gitphoto",
  description: "Inicia sesión o crea tu cuenta privada de gitphoto.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const params = await searchParams;
  const initialMode = params.mode === "signup" ? "signup" : "login";
  const nextPath = params.next ?? "/dashboard";

  return <AuthForm initialMode={initialMode} nextPath={nextPath} />;
}
