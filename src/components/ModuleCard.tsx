import { Lock } from "lucide-react";
import Link from "next/link";
import type { ModuleDefinition } from "@/lib/modules";

export function ModuleCard({
  module,
  active,
}: {
  module: ModuleDefinition;
  active: boolean;
}) {
  if (!active) {
    return <LockedModule module={module} />;
  }
  return (
    <Link href={module.href} className="card block transition hover:border-brand-500">
      <h2 className="text-base font-semibold">{module.title}</h2>
      <p className="mt-1 text-sm text-neutral-600">{module.description}</p>
      <span className="mt-3 inline-block text-sm font-semibold text-brand-700">Ouvrir →</span>
    </Link>
  );
}

export function LockedModule({ module }: { module: ModuleDefinition }) {
  return (
    <section className="card" aria-label={`Module verrouillé : ${module.title}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
          <Lock className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold">{module.title}</h2>
          <p className="mt-1 text-sm text-neutral-600">{module.description}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-neutral-500">{module.priceLabel} — abonnement via Paystack (plateforme).</p>
      <Link href="/dashboard/settings/payments" className="btn-primary mt-4">
        Débloquer ce module
      </Link>
      <p className="mt-2 text-xs text-neutral-400">
        Le déblocage nécessite la configuration Paystack de la plateforme. Aucun paiement n’est encaissé dans cette version.
      </p>
    </section>
  );
}
