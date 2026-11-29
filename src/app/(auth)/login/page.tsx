import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Connexion</h1>
      <p className="mt-1 text-sm text-neutral-600">Accédez à votre tableau de bord Business OS.</p>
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
