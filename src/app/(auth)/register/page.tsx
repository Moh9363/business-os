import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Créer mon entreprise</h1>
      <p className="mt-1 text-sm text-neutral-600">
        Créez votre compte, puis configurez votre entreprise, vos modules et vos moyens de paiement.
      </p>
      <div className="mt-6">
        <AuthForm mode="register" />
      </div>
      <p className="mt-4 text-center text-sm text-neutral-600">
        Déjà un compte ?{" "}
        <Link href="/login" className="font-semibold text-brand-700">Se connecter</Link>
      </p>
    </div>
  );
}
