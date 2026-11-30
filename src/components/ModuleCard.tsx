import { CalendarDays, Lock, MessageSquare, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import type { ModuleDefinition, ModuleId } from "@/lib/modules";

const MODULE_ICONS: Record<ModuleId, typeof Store> = {
  catalog: Store,
  pos: ShoppingBag,
  reviews: MessageSquare,
  tickets: CalendarDays,
};

export function ModuleCard({
  module,
  active,
}: {
  module: ModuleDefinition;
  active: boolean;
}) {
  const Icon = MODULE_ICONS[module.id];
  if (!active) {
    return <LockedModule module={module} icon={Icon} />;
  }
  return (
    <Link href={module.href} className="card card-hover block">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h2 className="mt-3 text-base font-bold">{module.title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-neutral-600">{module.description}</p>
      <span className="mt-3 inline-block text-sm font-semibold text-brand-700">Ouvrir →</span>
    </Link>
  );
}

export function LockedModule({
  module,
  icon: Icon,
}: {
  module: ModuleDefinition;
  icon: typeof Store;
}) {
  return (
    <section className="card" aria-label={`Module verrouillé : ${module.title}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-bold">{module.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">{module.description}</p>
        </div>
        <Lock className="ml-auto h-5 w-5 shrink-0 text-neutral-400" aria-hidden />
      </div>
      <p className="mt-3 text-sm text-neutral-500">
        {module.priceLabel} — abonnement via Paystack (plateforme). Le paiement
        en ligne est en cours d&apos;activation : aucun paiement n&apos;est
        encaissé pour le moment.
      </p>
      <Link href="/dashboard/settings/payments" className="btn-secondary mt-4">
        Débloquer ce module
      </Link>
    </section>
  );
}
