import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { Brand } from "@/components/Brand";
import { ConfigWarning } from "@/components/ConfigWarning";
import { Sidebar } from "@/components/Sidebar";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Toutes les routes /dashboard/* tournent sur le Edge Runtime Cloudflare :
// sans cela, @cloudflare/next-on-pages refuse le build dès que Supabase
// est configuré (routes dynamiques non-edge).
export const runtime = "edge";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  if (configured) {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-neutral-50">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <header className="border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
          <Brand href="/dashboard" />
        </header>
        <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-4 sm:pt-6 md:pb-10">
          {!configured && (
            <div className="mb-4">
              <ConfigWarning message="Supabase n’est pas configuré : les données affichées sont des libellés d’exemple, aucune donnée réelle n’est chargée." />
            </div>
          )}
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
