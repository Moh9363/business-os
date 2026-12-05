"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/browser";
import { ConfigWarning } from "./ConfigWarning";

const authSchema = z.object({
  email: z.string().email("Adresse e-mail invalide."),
  password: z.string().min(8, "Mot de passe : 8 caractères minimum."),
});

type AuthErrorLike = {
  message: string;
  status?: number | null;
  code?: string | null;
};

/**
 * Traduit les erreurs Supabase les plus courantes en français clair.
 * Les autres messages restent affichés tels quels.
 */
function translateAuthError(error: AuthErrorLike, mode: "login" | "register"): string {
  const message = error.message ?? "";
  const isRateLimit =
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    /rate limit|only request this after/i.test(message);
  if (isRateLimit) {
    return "Trop de demandes d'e-mail en peu de temps. Attendez quelques minutes avant de réessayer, et ne créez pas un second compte.";
  }
  if (mode === "register" && /user already registered/i.test(message)) {
    return "Un compte existe déjà avec cette adresse. Connectez-vous, ou demandez la réinitialisation du mot de passe.";
  }
  return message;
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const configured = isSupabaseConfigured();

  async function signInWithGoogle() {
    setError(null);
    setSuccess(null);
    if (!configured) {
      setError("Supabase n’est pas configuré : renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY dans .env.local.");
      return;
    }
    setOauthLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        // Le retour OAuth de Supabase revient ici : échange du code
        // contre une session, puis redirection vers le tableau de bord
        // (ou la création de boutique pour une inscription).
        redirectTo: `${window.location.origin}/auth/callback?next=${mode === "register" ? "/dashboard/new" : "/dashboard"}`,
      },
    });
    setOauthLoading(false);
    if (error) {
      setError(
        "La connexion Google n’est pas encore activée côté Supabase. Activez le fournisseur Google dans Supabase avec les identifiants OAuth Google Cloud, puis réessayez.",
      );
    }
    // Sans erreur, Supabase redirige vers Google : rien d’autre à faire ici.
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = authSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    if (!configured) {
      setError("Supabase n’est pas configuré : renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY dans .env.local.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              // Le lien de confirmation Supabase revient ici : échange du
              // code PKCE contre une session, puis /dashboard/new.
              emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard/new`,
            },
          });
    setLoading(false);
    if (result.error) {
      setError(translateAuthError(result.error as AuthErrorLike, mode));
      return;
    }
    if (mode === "register") {
      // Supabase renvoie un utilisateur aux identités vides (sans erreur)
      // quand l'adresse est déjà inscrite : ne pas le présenter comme
      // une création réussie.
      const identities = result.data.user?.identities;
      if (identities && identities.length === 0) {
        setError(
          "Un compte existe déjà avec cette adresse. Connectez-vous, ou demandez la réinitialisation du mot de passe.",
        );
        return;
      }
      // Confirmation e-mail activée : compte créé sans session. Ne pas
      // rediriger vers /dashboard (le guard renverrait vers /login sans
      // explication) : dire à l'utilisateur de vérifier sa boîte e-mail.
      if (!result.data.session) {
        setSuccess(
          "Compte créé. Vérifiez votre boîte e-mail et cliquez sur le lien de confirmation, puis connectez-vous.",
        );
        return;
      }
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4" noValidate>
      {!configured && (
        <ConfigWarning message="Les variables Supabase sont absentes : la connexion ne peut pas aboutir tant que .env.local n’est pas rempli (voir .env.example)." />
      )}
      <div>
        <label className="label" htmlFor="email">Adresse e-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>
      )}
      {success && (
        <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{success}</p>
      )}
      <button type="submit" disabled={loading || oauthLoading} className="btn-primary">
        {loading ? "Veuillez patienter…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
      <div className="flex items-center gap-3 text-sm text-gray-500" aria-hidden="true">
        <span className="h-px flex-1 bg-gray-200" />
        <span>ou</span>
        <span className="h-px flex-1 bg-gray-200" />
      </div>
      <button type="button" onClick={signInWithGoogle} disabled={loading || oauthLoading} className="btn-secondary">
        {oauthLoading ? "Veuillez patienter…" : "Continuer avec Google"}
      </button>
    </form>
  );
}
