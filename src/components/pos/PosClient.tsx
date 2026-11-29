"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { formatCurrency } from "@/lib/currency";
import {
  buildCreditReminderMessage,
  cartTotal,
  computeNetProfit,
  whatsappShareLink,
} from "@/lib/shop-helpers";
import { countQueuedSales, getQueuedSales, queueOfflineSale, removeQueuedSale } from "@/lib/offline-db";
import { createClient } from "@/lib/supabase/browser";
import { isLowStock, isOutOfStock, type Expense, type Order, type PublicProduct, type StaffRole } from "@/lib/types";
import { expenseSchema, posSaleSchema } from "@/lib/validation";
import type { DailySummary } from "@/lib/data";

interface CartLine {
  product: PublicProduct;
  quantity: number;
}

interface PosClientProps {
  businessId: string;
  businessName: string;
  currency: string;
  role: StaffRole | "demo";
  isOwner: boolean;
  configured: boolean;
  readOnly: boolean;
  initialProducts: PublicProduct[];
  initialExpenses: Expense[];
  initialSales: Order[];
  initialCreditOrders: Order[];
  initialSummary: DailySummary;
}

export function PosClient({
  businessId,
  businessName,
  currency,
  role,
  isOwner,
  configured,
  readOnly,
  initialProducts,
  initialExpenses,
  initialSales,
  initialCreditOrders,
  initialSummary,
}: PosClientProps) {
  const [products, setProducts] = useState<PublicProduct[]>(initialProducts);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "momo" | "card" | "credit">("cash");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [sales, setSales] = useState<Order[]>(initialSales);
  const [creditOrders, setCreditOrders] = useState<Order[]>(initialCreditOrders);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [lastSale, setLastSale] = useState<Order | null>(null);
  const [reminderDraft, setReminderDraft] = useState<string | null>(null);

  const total = useMemo(
    () => cartTotal(cart.map((line) => ({ quantity: line.quantity, unit_price: line.product.price }))),
    [cart],
  );

  const summary = useMemo(() => {
    if (!configured) {
      // En mode Exemple, le calcul local porte sur les ventes/ dépenses du jour affichées.
      return computeNetProfit(sales, expenses);
    }
    return {
      grossProfit: initialSummary.grossProfit,
      expensesTotal: expenses.reduce((s, e) => s + e.amount, 0),
      netProfit: initialSummary.grossProfit - expenses.reduce((s, e) => s + e.amount, 0),
      salesTotal: initialSummary.salesTotal,
    };
  }, [configured, sales, expenses, initialSummary]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    void countQueuedSales().then(setQueuedCount);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  function addToCart(product: PublicProduct) {
    if (readOnly || isOutOfStock(product)) return;
    setCart((prev) => {
      const existing = prev.find((line) => line.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock_quantity) return prev;
        return prev.map((line) => (line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const next = line.quantity + delta;
          return { ...line, quantity: Math.max(0, Math.min(next, line.product.stock_quantity)) };
        })
        .filter((line) => line.quantity > 0),
    );
  }

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => !q || p.name.toLowerCase().includes(q));
  }, [products, search]);

  async function checkout(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (readOnly) {
      setError("Mode lecture seule : connectez-vous avec un compte staff (owner ou cashier) pour encaisser.");
      return;
    }
    if (cart.length === 0) {
      setError("Le panier est vide.");
      return;
    }
    const parsed = posSaleSchema.safeParse({
      customer_name: customerName.trim() || "Client comptoir",
      customer_phone: customerPhone.trim() || undefined,
      delivery_location: "",
      customer_gps: null,
      items: cart.map((line) => ({
        product_id: line.product.id,
        name: line.product.name,
        quantity: line.quantity,
        unit_price: line.product.price,
      })),
      payment_method: paymentMethod,
      due_date: dueDate || undefined,
    });
    if (!parsed.success) {
      const first = (parsed.error as z.ZodError).issues[0];
      setError(first?.message ?? "Données de vente invalides.");
      return;
    }

    const payload = { ...parsed.data, business_id: businessId };
    setSubmitting(true);
    try {
      // Hors-ligne + cash : mise en file IndexedDB, sans fausse synchronisation.
      if (!navigator.onLine && paymentMethod === "cash") {
        await queueOfflineSale(payload as unknown as Record<string, unknown>);
        setQueuedCount(await countQueuedSales());
        const queuedOrder: Order = {
          id: `file-${Date.now()}`,
          business_id: businessId,
          order_number: `POS-FILE-${Math.floor(1000 + Math.random() * 9000)}`,
          source: "pos",
          cashier_id: null,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone ?? null,
          delivery_location: null,
          customer_gps: null,
          items: payload.items.map((i) => ({ ...i, unit_cost_price: null })),
          total_amount: total,
          payment_method: "cash",
          payment_status: "pending",
          due_date: null,
          payment_reference: null,
          created_at: new Date().toISOString(),
        };
        setLastSale(queuedOrder);
        setCart([]);
        setCustomerName("");
        setCustomerPhone("");
        setMessage("Hors-ligne : vente cash mise en file d'attente. Elle sera synchronisée dès le retour d'internet.");
        return;
      }

      if (!configured) {
        const demoOrder: Order = {
          id: `exemple-${Date.now()}`,
          business_id: businessId,
          order_number: `POS-EXEMPLE-${Math.floor(1000 + Math.random() * 9000)}`,
          source: "pos",
          cashier_id: null,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone ?? null,
          delivery_location: null,
          customer_gps: null,
          items: payload.items.map((i) => ({ ...i, unit_cost_price: null })),
          total_amount: total,
          payment_method: payload.payment_method,
          payment_status: payload.payment_method === "credit" ? "pending" : "paid",
          due_date: payload.due_date ?? null,
          payment_reference: null,
          created_at: new Date().toISOString(),
        };
        setProducts((prev) =>
          prev.map((p) => {
            const line = cart.find((l) => l.product.id === p.id);
            return line && demoOrder.payment_status === "paid"
              ? { ...p, stock_quantity: Math.max(0, p.stock_quantity - line.quantity) }
              : p;
          }),
        );
        setSales((prev) => [demoOrder, ...prev]);
        if (payload.payment_method === "credit") setCreditOrders((prev) => [demoOrder, ...prev]);
        setLastSale(demoOrder);
        setCart([]);
        setCustomerName("");
        setCustomerPhone("");
        setDueDate("");
        setMessage("Vente enregistrée en mode Exemple uniquement — aucune vente réelle n'a été transmise.");
        return;
      }

      const response = await fetch("/api/pos/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok) {
        setError(result.error ?? "Enregistrement de la vente impossible.");
        return;
      }
      if (!result.order) {
        setError("Réponse du serveur incomplète.");
        return;
      }
      const saved: Order = {
        ...result.order,
        business_id: businessId,
        source: "pos",
        cashier_id: null,
        customer_name: payload.customer_name,
        customer_phone: payload.customer_phone ?? null,
        delivery_location: null,
        customer_gps: null,
        items: payload.items.map((i) => ({ ...i, unit_cost_price: null })),
        payment_reference: null,
      };
      setSales((prev) => [saved, ...prev]);
      if (payload.payment_method === "credit") setCreditOrders((prev) => [saved, ...prev]);
      setProducts((prev) =>
        prev.map((p) => {
          const line = cart.find((l) => l.product.id === p.id);
          return line && saved.payment_status === "paid"
            ? { ...p, stock_quantity: Math.max(0, p.stock_quantity - line.quantity) }
            : p;
        }),
      );
      setLastSale(saved);
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setDueDate("");
      setMessage(
        payload.payment_method === "credit"
          ? "Vente à crédit enregistrée — elle apparaîtra dans le carnet de crédits."
          : "Vente encaissée — le stock a été déduit par le trigger SQL.",
      );
    } catch {
      setError("Enregistrement impossible. Vérifiez votre connexion — une vente cash peut être mise en file hors-ligne.");
    } finally {
      setSubmitting(false);
    }
  }

  async function syncQueued() {
    setError(null);
    setMessage(null);
    if (!navigator.onLine) {
      setError("Toujours hors-ligne : la synchronisation attend le retour d'internet.");
      return;
    }
    if (!configured) {
      setMessage("Mode Exemple : la file ne peut pas être synchronisée sans Supabase. Les ventes restent en file sur cet appareil.");
      return;
    }
    const queued = await getQueuedSales();
    let synced = 0;
    let failed = 0;
    for (const sale of queued) {
      const response = await fetch("/api/pos/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sale.payload),
      });
      if (response.ok) {
        await removeQueuedSale(sale.id);
        synced += 1;
      } else {
        failed += 1;
      }
    }
    setQueuedCount(await countQueuedSales());
    setMessage(
      failed > 0
        ? `${synced} vente(s) synchronisée(s), ${failed} en échec — elles restent en file. Vérifiez le stock avant de réessayer.`
        : `${synced} vente(s) synchronisée(s).`,
    );
  }

  async function addExpense(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = expenseSchema.safeParse({ title: expenseTitle, amount: Number(expenseAmount) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dépense invalide.");
      return;
    }
    if (!configured) {
      setExpenses((prev) => [
        {
          id: `exemple-${Date.now()}`,
          business_id: businessId,
          recorded_by: null,
          title: parsed.data.title,
          amount: parsed.data.amount,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setExpenseTitle("");
      setExpenseAmount("");
      setMessage("Dépense ajoutée en mode Exemple uniquement.");
      return;
    }
    const response = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...parsed.data, business_id: businessId }),
    });
    const result = (await response.json()) as { expense?: Expense; error?: string };
    if (!response.ok) {
      setError(result.error ?? "Enregistrement de la dépense impossible.");
      return;
    }
    if (result.expense) {
      setExpenses((prev) => [{ ...result.expense!, business_id: businessId, recorded_by: null }, ...prev]);
    }
    setExpenseTitle("");
    setExpenseAmount("");
    setMessage("Dépense enregistrée.");
  }

  async function deleteSale(order: Order) {
    if (!isOwner) return;
    if (!window.confirm(`Supprimer la vente ${order.order_number} ? Le stock ne sera pas recrédité automatiquement.`)) return;
    if (!configured) {
      setSales((prev) => prev.filter((s) => s.id !== order.id));
      setMessage("Vente supprimée en mode Exemple uniquement (owner).");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("orders").delete().eq("id", order.id).eq("business_id", businessId);
    if (error) {
      setError(`Suppression impossible : ${error.message}`);
      return;
    }
    setSales((prev) => prev.filter((s) => s.id !== order.id));
    setMessage("Vente supprimée (owner uniquement).");
  }

  async function markCreditPaid(order: Order) {
    setError(null);
    if (!configured) {
      setCreditOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
      setSales((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
      setMessage("Crédit marqué payé en mode Exemple — le stock a été déduit localement dans cet écran.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", order.id)
      .eq("business_id", businessId);
    if (error) {
      setError(`Mise à jour impossible : ${error.message}`);
      return;
    }
    setCreditOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
    setSales((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
    setMessage("Crédit marqué payé — le stock a été déduit par le trigger SQL.");
  }

  const sortedCredits = [...creditOrders]
    .filter((o) => o.payment_status !== "paid")
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-3 py-1 font-semibold ${isOnline ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
          {isOnline ? "En ligne" : "Hors-ligne"}
        </span>
        <span className="rounded-full bg-neutral-100 px-3 py-1 font-semibold text-neutral-700">
          Rôle : {role === "demo" ? "Démo (lecture seule)" : role}
        </span>
        {queuedCount > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">
            {queuedCount} vente(s) en attente de synchronisation
          </span>
        )}
        {queuedCount > 0 && (
          <button type="button" className="btn-secondary !min-h-[44px]" onClick={() => void syncQueued()}>
            Synchroniser la file
          </button>
        )}
      </div>

      {readOnly && (
        <p role="note" className="no-print rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Mode démo verrouillé en lecture seule : les boutons d&apos;encaissement sont désactivés tant qu&apos;aucun compte
          staff (owner ou cashier) n&apos;est connecté. Aucun prix d&apos;achat n&apos;est affiché.
        </p>
      )}
      {!configured && !readOnly && (
        <p role="note" className="no-print rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Supabase n&apos;est pas configuré : les ventes ci-dessous sont des exemples locaux, non enregistrées en base.
        </p>
      )}
      {message && (
        <p role="status" className="no-print rounded-xl bg-green-50 p-3 text-sm text-green-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="no-print rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="no-print">
        <label className="label" htmlFor="pos-search">Rechercher un produit</label>
        <input id="pos-search" type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom du produit…" />
      </div>

      <section aria-label="Produits" className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3">
        {visibleProducts.map((product) => (
          <button
            key={product.id}
            type="button"
            disabled={readOnly || isOutOfStock(product)}
            onClick={() => addToCart(product)}
            className="card min-h-[96px] text-left transition hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="block font-semibold">{product.name}</span>
            <span className="mt-1 block text-sm text-neutral-600">{formatCurrency(product.price, currency as "GHS")}</span>
            <span className="mt-1 block text-xs text-neutral-500">
              Stock : {product.stock_quantity}
              {!isOutOfStock(product) && isLowStock(product) && " — stock bas"}
              {isOutOfStock(product) && " — rupture"}
            </span>
          </button>
        ))}
        {visibleProducts.length === 0 && <p className="card text-sm text-neutral-600">Aucun produit ne correspond.</p>}
      </section>

      <form onSubmit={checkout} className="no-print card space-y-4" noValidate>
        <h2 className="text-lg font-bold">Panier — {businessName}</h2>
        {cart.length === 0 ? (
          <p className="text-sm text-neutral-600">Panier vide. Touchez un produit pour l&apos;ajouter.</p>
        ) : (
          <ul className="space-y-2">
            {cart.map((line) => (
              <li key={line.product.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  {line.product.name} — {formatCurrency(line.product.price, currency as "GHS")}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <button type="button" aria-label={`Retirer un ${line.product.name}`} className="btn-secondary !min-h-[44px] !w-[44px] !px-0" onClick={() => changeQty(line.product.id, -1)}>
                    −
                  </button>
                  <span className="w-8 text-center font-semibold">{line.quantity}</span>
                  <button type="button" aria-label={`Ajouter un ${line.product.name}`} className="btn-secondary !min-h-[44px] !w-[44px] !px-0" onClick={() => changeQty(line.product.id, 1)}>
                    +
                  </button>
                  <span className="w-20 text-right font-semibold">{formatCurrency(line.product.price * line.quantity, currency as "GHS")}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="flex justify-between border-t border-neutral-200 pt-3 text-base font-bold">
          <span>Total</span>
          <span>{formatCurrency(total, currency as "GHS")}</span>
        </p>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Mode de paiement">
          {(["cash", "momo", "card", "credit"] as const).map((method) => (
            <button
              key={method}
              type="button"
              role="radio"
              aria-checked={paymentMethod === method}
              onClick={() => setPaymentMethod(method)}
              className={`min-h-[52px] rounded-xl border px-3 py-2 text-sm font-semibold ${
                paymentMethod === method ? "border-brand-600 bg-brand-50 text-brand-700" : "border-neutral-300 bg-white"
              }`}
            >
              {method === "cash" ? "Cash" : method === "momo" ? "MoMo" : method === "card" ? "Carte" : "Crédit client"}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pos-customer">Nom du client</label>
            <input id="pos-customer" className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Client comptoir si vide" />
          </div>
          <div>
            <label className="label" htmlFor="pos-phone">Téléphone du client</label>
            <input id="pos-phone" type="tel" className="input" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+233 …" />
          </div>
        </div>
        {paymentMethod === "credit" && (
          <div>
            <label className="label" htmlFor="pos-due">Date d&apos;échéance *</label>
            <input id="pos-due" type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            <p className="mt-1 text-xs text-neutral-500">Une relance sera préparée le jour de l&apos;échéance (aucun SMS n&apos;est envoyé sans clé SMS).</p>
          </div>
        )}
        <button type="submit" disabled={submitting || readOnly || cart.length === 0} className="btn-primary">
          {submitting ? "Encaissement…" : !isOnline && paymentMethod === "cash" ? "Mettre en file (hors-ligne, cash)" : `Encaisser — ${formatCurrency(total, currency as "GHS")}`}
        </button>
        {!isOnline && paymentMethod !== "cash" && (
          <p className="text-xs text-neutral-500">Hors-ligne : seuls les encaissements cash peuvent être mis en file. Les autres modes attendent le retour d&apos;internet.</p>
        )}
      </form>

      {lastSale && (
        <section className="no-print card" aria-label="Dernier ticket">
          <h2 className="text-base font-semibold">Dernier ticket : {lastSale.order_number}</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Total {formatCurrency(lastSale.total_amount, currency as "GHS")} — {lastSale.payment_method} —{" "}
            {lastSale.payment_status === "paid" ? "payé" : "en attente"}
          </p>
          <button type="button" className="btn-secondary mt-3" onClick={() => window.print()}>
            Imprimer le ticket (58 mm / 80 mm)
          </button>
        </section>
      )}

      {/* Zone d'impression : visible uniquement à l'impression (voir globals.css). */}
      {lastSale && (
        <div className="print-area" aria-hidden="true">
          <div className="ticket">
            <p className="ticket-title">{businessName}</p>
            <p>Ticket {lastSale.order_number}</p>
            <p>{new Date(lastSale.created_at).toLocaleString("fr-FR")}</p>
            <hr />
            {lastSale.items.map((item, i) => (
              <p key={i}>
                {item.name} × {item.quantity} — {formatCurrency(item.unit_price * item.quantity, currency as "GHS")}
              </p>
            ))}
            <hr />
            <p className="ticket-total">Total : {formatCurrency(lastSale.total_amount, currency as "GHS")}</p>
            <p>
              {lastSale.payment_method} — {lastSale.payment_status === "paid" ? "payé" : "en attente"}
            </p>
            <p>Merci de votre visite.</p>
          </div>
        </div>
      )}

      {isOwner && (
        <section className="no-print card" aria-label="Bénéfice net du jour">
          <h2 className="text-lg font-bold">Bénéfice net réel du jour (owner uniquement)</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Formule : (ventes payées − prix d&apos;achat des articles vendus) − dépenses du jour. Calculée par la fonction
            SQL <code>daily_net_profit()</code> quand Supabase est branché, sinon calcul local équivalent sur les données affichées.
          </p>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Ventes payées du jour</dt>
              <dd className="font-semibold">{formatCurrency(summary.salesTotal, currency as "GHS")}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Marge brute (ventes − prix d&apos;achat)</dt>
              <dd className="font-semibold">{formatCurrency(summary.grossProfit, currency as "GHS")}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Dépenses du jour</dt>
              <dd className="font-semibold">− {formatCurrency(summary.expensesTotal, currency as "GHS")}</dd>
            </div>
            <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-bold">
              <dt>Bénéfice net</dt>
              <dd>{formatCurrency(summary.netProfit, currency as "GHS")}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-neutral-500">
            Le caissier ne voit jamais ce bloc, ni les prix d&apos;achat, ni les bénéfices.
          </p>
        </section>
      )}

      <section className="no-print card" aria-label="Dépenses de caisse">
        <h2 className="text-lg font-bold">Dépenses de caisse du jour</h2>
        <form onSubmit={addExpense} className="mt-3 flex flex-col gap-3 sm:flex-row" noValidate>
          <input aria-label="Libellé de la dépense" className="input sm:flex-1" value={expenseTitle} onChange={(e) => setExpenseTitle(e.target.value)} placeholder="Électricité, eau, transport…" />
          <input aria-label="Montant de la dépense" type="number" min="0" step="0.01" inputMode="decimal" className="input sm:w-40" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder={`Montant (${currency})`} />
          <button type="submit" className="btn-secondary" disabled={readOnly}>
            Enregistrer
          </button>
        </form>
        <ul className="mt-3 space-y-1 text-sm">
          {expenses.map((expense) => (
            <li key={expense.id} className="flex justify-between">
              <span>{expense.title}</span>
              <span className="font-semibold">{formatCurrency(expense.amount, currency as "GHS")}</span>
            </li>
          ))}
          {expenses.length === 0 && <li className="text-neutral-600">Aucune dépense enregistrée aujourd&apos;hui.</li>}
        </ul>
      </section>

      <section className="no-print card" aria-label="Ventes du jour">
        <h2 className="text-lg font-bold">Ventes du jour</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {sales.map((sale) => (
            <li key={sale.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2">
              <span>
                {sale.order_number} — {formatCurrency(sale.total_amount, currency as "GHS")} — {sale.payment_method} —{" "}
                {sale.payment_status === "paid" ? "payé" : "en attente"}
              </span>
              {isOwner && (
                <button type="button" className="btn-secondary !min-h-[44px]" onClick={() => void deleteSale(sale)}>
                  Supprimer (owner)
                </button>
              )}
            </li>
          ))}
          {sales.length === 0 && <li className="text-neutral-600">Aucune vente aujourd&apos;hui.</li>}
        </ul>
        {!isOwner && <p className="mt-2 text-xs text-neutral-500">Le caissier ne peut ni supprimer ni annuler une vente passée.</p>}
      </section>

      <section className="no-print card" aria-label="Carnet de crédits">
        <h2 className="text-lg font-bold">Carnet de crédits — dettes clients</h2>
        <p className="mt-1 text-sm text-neutral-600">Trié par date d&apos;échéance. Le rappel prépare un message — aucun SMS n&apos;est envoyé sans clé SMS configurée.</p>
        {sortedCredits.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600">Aucun crédit impayé.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {sortedCredits.map((order) => (
              <li key={order.id} className="rounded-xl border border-neutral-200 p-3">
                <p className="font-semibold">
                  {order.customer_name} — {formatCurrency(order.total_amount, currency as "GHS")}
                </p>
                <p className="text-sm text-neutral-600">
                  Commande {order.order_number} — échéance : {order.due_date ?? "non renseignée"}
                  {order.customer_phone ? ` — ${order.customer_phone}` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setReminderDraft(buildCreditReminderMessage(order, businessName, currency))}
                  >
                    Préparer le rappel
                  </button>
                  <button type="button" className="btn-primary" onClick={() => void markCreditPaid(order)}>
                    Marquer payé
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {reminderDraft && (
          <div className="mt-4 rounded-xl bg-neutral-50 p-4">
            <p className="text-sm font-semibold">Brouillon de rappel (à envoyer par SMS / WhatsApp) :</p>
            <p className="mt-2 whitespace-pre-line text-sm">{reminderDraft}</p>
            <a href={whatsappShareLink(reminderDraft)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3">
              Ouvrir dans WhatsApp
            </a>
            <p className="mt-2 text-xs text-neutral-500">
              Aucun envoi automatique : la clé SMS (Arkesel / mNotify) et le solde sms_balance restent à configurer.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
