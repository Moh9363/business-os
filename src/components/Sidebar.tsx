import {
  CalendarDays,
  CreditCard,
  Globe,
  Home,
  MessageSquare,
  Palette,
  ScanLine,
  Settings,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: Home },
  { href: "/dashboard/catalog", label: "Catalogue & commandes", icon: Store },
  { href: "/pos", label: "Caisse POS", icon: ShoppingBag },
  { href: "/dashboard/reviews", label: "Avis Google", icon: MessageSquare },
  { href: "/dashboard/events", label: "Événements & billets", icon: CalendarDays },
  { href: "/dashboard/crm", label: "Clients (CRM)", icon: Users },
  { href: "/dashboard/domains", label: "Domaines", icon: Globe },
  { href: "/dashboard/settings/payments", label: "Paiements", icon: CreditCard },
  { href: "/dashboard/settings/appearance", label: "Apparence de la boutique", icon: Palette },
  { href: "/scanner", label: "Scanner QR", icon: ScanLine },
];

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white p-4 md:block">
      <div className="mb-6 px-2">
        <Brand href="/dashboard" />
      </div>
      <nav aria-label="Navigation principale">
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <li key={`${href}-${label}`}>
              <Link
                href={href}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
              >
                <Icon className="h-5 w-5 text-neutral-500" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="mt-6 px-2 text-xs text-neutral-400">
        Paiement à la livraison, Mobile Money et cartes — selon la configuration du marchand.
      </p>
      <Link href="/dashboard/settings/payments" className="mt-2 flex items-center gap-2 px-2 text-xs text-neutral-500">
        <Settings className="h-4 w-4" aria-hidden /> Paramètres
      </Link>
    </aside>
  );
}
