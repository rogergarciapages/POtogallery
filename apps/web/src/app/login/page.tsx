import { AuthForm } from "@/features/auth/AuthForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acceso — gitphoto",
  description: "Inicia sesión o crea tu cuenta privada de gitphoto.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const initialMode = params.mode === "signup" ? "signup" : "login";
  const nextPath = params.next ?? "/dashboard";
  const initialError =
    params.error === "oauth" || params.error === "auth_callback"
      ? "No se pudo completar el acceso con el proveedor externo. Inténtalo de nuevo."
      : null;

  return (
    <AuthForm
      initialMode={initialMode}
      nextPath={nextPath}
      initialError={initialError}
    />
  );
}
