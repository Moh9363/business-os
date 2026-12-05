import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

// Route dynamique (lit le paramètre ?error=...) : runtime Node.js
// par défaut sous @opennextjs/cloudflare (Workers).

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string; detail?: string }>;
}) {
  const sp = searchParams ? await searchParams : undefined;
  const detail = (sp?.detail ?? "").slice(0, 160);
  return (
    <div>
      <h1 className="text-2xl font-bold">Connexion</h1>
      <p className="mt-1 text-sm text-neutral-600">Accédez à votre tableau de bord Business OS.</p>
      {sp?.error === "confirmation" && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          La confirmation n&apos;a pas pu aboutir (lien invalide ou expiré). Si votre
          adresse e-mail est déjà confirmée, connectez-vous directement ci-dessous.
        </p>
      )}
      {sp?.error === "callback" && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          La connexion n&apos;a pas pu aboutir.
          {detail ? ` Détail : ${detail}` : ""}
        </p>
      )}
      <div className="mt-6">
        <AuthForm mode="login" />
      </div>
      <p className="mt-4 text-center text-sm text-neutral-600">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-semibold text-brand-700">Créer un compte</Link>
      </p>
    </div>
  );
}
