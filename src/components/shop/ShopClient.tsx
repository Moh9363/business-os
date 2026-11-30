"use client";

import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { formatCurrency } from "@/lib/currency";
import {
  buildRiderMessage,
  cartTotal,
  googleMapsLink,
  orderItemLabel,
  parseGpsText,
  verificationLink,
  whatsappShareLink,
} from "@/lib/shop-helpers";
import { isLowStock, isOutOfStock, type Business, type Category, type DeliveryZone, type Order, type PaymentSettingsPublic, type ProductVariant, type PublicProduct } from "@/lib/types";
import { createOrderSchema } from "@/lib/validation";
import { Receipt } from "@/components/Receipt";

interface CartLine {
  key: string;
  product: PublicProduct;
  variantName: string | null;
  unitPrice: number;
  stock: number;
  quantity: number;
}

function variantOptions(product: PublicProduct): { name: string | null; price: number; stock: number }[] {
  const base = { name: null, price: product.price, stock: product.stock_quantity };
  const variants = (product.variants ?? []).map((v: ProductVariant) => ({
    name: v.name,
    price: v.price,
    stock: v.stock_quantity,
  }));
  return [base, ...variants];
}

export function ShopClient({
  business,
  products,
  categories,
  zones,
  paymentSettings,
  configured,
  slug,
}: {
  business: Business;
  products: PublicProduct[];
  categories: Category[];
  zones: DeliveryZone[];
  paymentSettings: PaymentSettingsPublic | null;
  configured: boolean;
  slug: string;
}) {
  const currency = business.currency;
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [gpsText, setGpsText] = useState("");
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"momo" | "cash" | "card">("momo");
  const [error, setError] = useState<string | null>(null);
  const [paystackError, setPaystackError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const subtotal = useMemo(
    () => cartTotal(cart.map((line) => ({ quantity: line.quantity, unit_price: line.unitPrice }))),
    [cart],
  );

  const visibleProducts = useMemo(
    () => (categoryFilter === "all" ? products : products.filter((p) => p.category_id === categoryFilter)),
    [products, categoryFilter],
  );

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null;

  function selectedOption(product: PublicProduct) {
    const chosen = selectedVariants[product.id];
    const options = variantOptions(product);
    return options.find((o) => o.name === chosen) ?? options[0];
  }

  function addToCart(product: PublicProduct) {
    const option = selectedOption(product);
    if (option.stock <= 0) return;
    const key = `${product.id}::${option.name ?? ""}`;
    setCart((prev) => {
      const existing = prev.find((line) => line.key === key);
      if (existing) {
        if (existing.quantity + 1 > option.stock) return prev;
        return prev.map((line) => (line.key === key ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [...prev, { key, product, variantName: option.name, unitPrice: option.price, stock: option.stock, quantity: 1 }];
    });
  }

  function changeQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.key !== key) return line;
          const next = line.quantity + delta;
          return { ...line, quantity: Math.max(0, Math.min(next, line.stock)) };
        })
        .filter((line) => line.quantity > 0),
    );
  }

  function captureGps() {
    if (!("geolocation" in navigator)) {
      setGpsStatus("La géolocalisation n'est pas disponible sur cet appareil. Saisissez votre adresse manuellement.");
      return;
    }
    setGpsStatus("Capture de la position…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        setGpsText(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        setGpsStatus(`Position capturée (précision environ ${Math.round(accuracy)} m).`);
      },
      () => setGpsStatus("Position refusée ou indisponible. Vous pouvez saisir votre adresse manuellement, ou coller vos coordonnées."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const provider = paymentSettings?.provider ?? null;
  const isPaystack = provider === "paystack";

  async function onSubmitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPaystackError(null);
    if (cart.length === 0) {
      setError("Votre panier est vide.");
      return;
    }
    if (isPaystack && configured && !email.trim()) {
      setError("Une adresse e-mail est requise pour le paiement en ligne Paystack. Pour payer en espèces ou par Mobile Money direct, le marchand doit configurer ce mode dans ses paiements.");
      return;
    }
    const gps = gpsText.trim() ? parseGpsText(gpsText) : null;
    if (gpsText.trim() && !gps) {
      setError("Position GPS invalide. Format attendu : latitude, longitude (ex. 5.6037, -0.1870).");
      return;
    }
    const deliveryLocation = selectedZone
      ? `[${selectedZone.name}] ${address}`.trim()
      : address;
    const parsed = createOrderSchema.safeParse({
      customer_name: name,
      customer_phone: phone,
      delivery_location: deliveryLocation,
      customer_gps: gps,
      items: cart.map((line) => ({
        product_id: line.product.id,
        name: line.product.name,
        variant_name: line.variantName ?? null,
        quantity: line.quantity,
        unit_price: line.unitPrice,
      })),
      payment_method: paymentMethod,
    });
    if (!parsed.success) {
      const first = (parsed.error as z.ZodError).issues[0];
      setError(first?.message ?? "Données de commande invalides.");
      return;
    }

    setSubmitting(true);
    try {
      if (!configured) {
        const demoOrder: Order = {
          id: `exemple-${Date.now()}`,
          business_id: business.id,
          order_number: `CMD-EXEMPLE-${Math.floor(1000 + Math.random() * 9000)}`,
          source: "shop",
          cashier_id: null,
          customer_name: parsed.data.customer_name,
          customer_phone: parsed.data.customer_phone,
          delivery_location: parsed.data.delivery_location || null,
          customer_gps: gps,
          items: parsed.data.items.map((item) => ({ ...item, variant_name: item.variant_name ?? null, unit_cost_price: null })),
          total_amount: subtotal,
          payment_method: parsed.data.payment_method,
          payment_status: "pending",
          due_date: null,
          payment_reference: null,
          created_at: new Date().toISOString(),
        };
        setCreatedOrder(demoOrder);
        setCart([]);
        return;
      }
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, business_id: business.id }),
      });
      const result = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok) {
        setError(result.error ?? "Enregistrement de la commande impossible.");
        return;
      }
      if (!result.order) {
        setError("Réponse du serveur incomplète.");
        return;
      }
      const order: Order = {
        ...result.order,
        business_id: business.id,
        source: "shop",
        cashier_id: null,
        customer_name: parsed.data.customer_name,
        customer_phone: parsed.data.customer_phone,
        delivery_location: parsed.data.delivery_location || null,
        customer_gps: gps,
        items: parsed.data.items.map((item) => ({ ...item, variant_name: item.variant_name ?? null, unit_cost_price: null })),
        due_date: null,
        payment_reference: result.order.payment_reference ?? null,
      };
      setCreatedOrder(order);
      setCart([]);

      if (isPaystack) {
        try {
          const initRes = await fetch("/api/payments/initialize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order_id: order.id, email: email.trim() }),
          });
          const initData = (await initRes.json()) as { authorization_url?: string; error?: string };
          if (!initRes.ok || !initData.authorization_url) {
            setPaystackError(
              initData.error ??
                "Le paiement en ligne n'a pas pu être initialisé. Votre commande est enregistrée : le marchand vous contactera pour confirmer et encaisser.",
            );
            return;
          }
          window.location.href = initData.authorization_url;
        } catch {
          setPaystackError("Le paiement en ligne n'a pas pu être initialisé. Votre commande est enregistrée : le marchand vous contactera.");
        }
      }
    } catch {
      setError("Enregistrement de la commande impossible. Vérifiez votre connexion et réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  if (createdOrder) {
    const verifyUrl =
      typeof window !== "undefined"
        ? verificationLink(window.location.origin, slug, createdOrder.order_number)
        : `/shop/${slug}?recu=${encodeURIComponent(createdOrder.order_number)}`;
    return (
      <div className="space-y-4">
        <div className="card text-center">
          <h2 className="text-xl font-bold">Commande reçue — merci !</h2>
          <p className="mt-1 text-sm text-neutral-600">
            {configured
              ? isPaystack
                ? "Votre commande est enregistrée. Vous allez être redirigé vers Paystack pour payer sur le compte du marchand. Le paiement sera confirmé automatiquement."
                : "Votre commande est enregistrée en attente de validation du paiement par le marchand. Le marchand vous contactera pour confirmer."
              : "Commande d'exemple uniquement — aucune commande réelle n'a été transmise au marchand."}
          </p>
          {paystackError && (
            <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {paystackError}
            </p>
          )}
          {googleMapsLink(createdOrder.customer_gps) && (
            <p className="mt-2 text-sm">
              <a href={googleMapsLink(createdOrder.customer_gps) ?? "#"} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                Voir ma position sur Google Maps
              </a>
            </p>
          )}
        </div>
        <Receipt order={createdOrder} businessName={business.name} logoUrl={business.logo_url} currency={currency} verifyUrl={verifyUrl} />
        <a
          href={whatsappShareLink(buildRiderMessage(createdOrder, business.name, currency))}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          Envoyer au livreur (WhatsApp)
        </a>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setCreatedOrder(null);
            setName("");
            setPhone("");
            setEmail("");
            setAddress("");
            setGpsText("");
          }}
        >
          Passer une nouvelle commande
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!configured && (
        <p role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Boutique d&apos;exemple : les produits ci-dessous sont des libellés de démonstration, aucune commande réelle ne sera transmise.
        </p>
      )}

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Filtrer par catégorie">
          <button type="button" className={categoryFilter === "all" ? "btn-primary" : "btn-secondary"} onClick={() => setCategoryFilter("all")}>
            Tout
          </button>
          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              className={categoryFilter === category.id ? "btn-primary" : "btn-secondary"}
              onClick={() => setCategoryFilter(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      )}

      <section aria-label="Catalogue" className="grid gap-3 sm:grid-cols-2">
        {visibleProducts.length === 0 && (
          <p className="card text-sm text-neutral-600">Aucun produit disponible pour le moment.</p>
        )}
        {visibleProducts.map((product) => {
          const option = selectedOption(product);
          const options = variantOptions(product);
          return (
            <article key={product.id} className="product-card">
              {product.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.image_url} alt={product.name} loading="lazy" className="h-44 w-full object-cover" />
              ) : (
                <div
                  aria-hidden
                  className="flex h-44 w-full items-center justify-center bg-brand-100 text-3xl font-extrabold text-brand-800"
                >
                  {product.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="flex flex-1 flex-col p-4">
              <h2 className="text-lg font-bold leading-snug">{product.name}</h2>
              {product.description && <p className="mt-1 text-sm text-neutral-600">{product.description}</p>}
              <p className="product-price mt-2">{formatCurrency(option.price, currency as "GHS")}</p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                Stock : {option.stock}
                {!isOutOfStock({ stock_quantity: option.stock }) && isLowStock({ stock_quantity: option.stock, low_stock_threshold: product.low_stock_threshold }) && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Stock bas</span>
                )}
                {isOutOfStock({ stock_quantity: option.stock }) && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Rupture</span>
                )}
                {product.publish_to_catalog && <span className="chip">Publié au catalogue</span>}
              </p>
              {options.length > 1 && (
                <div className="mt-3">
                  <label className="label" htmlFor={`variant-${product.id}`}>Variante</label>
                  <select
                    id={`variant-${product.id}`}
                    className="input"
                    value={selectedVariants[product.id] ?? ""}
                    onChange={(e) => setSelectedVariants((prev) => ({ ...prev, [product.id]: e.target.value }))}
                  >
                    <option value="">Base — {formatCurrency(product.price, currency as "GHS")}</option>
                    {product.variants.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} — {formatCurrency(v.price, currency as "GHS")}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button type="button" className="btn-primary mt-3 w-full" disabled={option.stock <= 0} onClick={() => addToCart(product)}>
                {option.stock <= 0 ? "Indisponible" : "Ajouter au panier"}
              </button>
              </div>
            </article>
          );
        })}
      </section>

      {zones.length > 0 && (
        <section aria-label="Livraison" className="card">
          <h2 className="text-lg font-bold">Livraison et retrait</h2>
          <ul className="mt-2 space-y-1 text-sm text-neutral-700">
            {zones.map((zone) => (
              <li key={zone.id}>
                {zone.pickup ? "Retrait sur place" : zone.name}
                {zone.estimated_days ? ` — ${zone.estimated_days}` : ""}
                {` — frais : ${formatCurrency(zone.fee, currency as "GHS")}${zone.min_order > 0 ? ` (minimum ${formatCurrency(zone.min_order, currency as "GHS")})` : ""}`}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">
            Les frais de livraison ne sont pas ajoutés au total ici : ils sont réglés selon les modalités du marchand, à la livraison ou au retrait. Aucune flotte de la plateforme.
          </p>
        </section>
      )}

      <section aria-label="Panier" className="card">
        <h2 className="text-lg font-bold">Votre panier</h2>
        {cart.length === 0 ? (
          <p className="mt-1 text-sm text-neutral-600">Panier vide. Touchez « Ajouter au panier » sur un produit.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {cart.map((line) => (
              <li key={line.key} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{line.product.name}{line.variantName ? ` — ${line.variantName}` : ""}</p>
                  <p className="text-sm text-neutral-600">{formatCurrency(line.unitPrice, currency as "GHS")} / unité</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" aria-label={`Retirer un ${line.product.name}`} className="btn-secondary !min-h-[44px] !w-[44px] !px-0" onClick={() => changeQty(line.key, -1)}>
                    −
                  </button>
                  <span className="w-8 text-center font-semibold" aria-label="Quantité">{line.quantity}</span>
                  <button type="button" aria-label={`Ajouter un ${line.product.name}`} className="btn-secondary !min-h-[44px] !w-[44px] !px-0" onClick={() => changeQty(line.key, 1)}>
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 flex justify-between border-t border-neutral-200 pt-3 text-base font-bold">
          <span>Total</span>
          <span>{formatCurrency(subtotal, currency as "GHS")}</span>
        </p>
        <p className="mt-1 text-xs text-neutral-500">Livraison : montant à confirmer avec le marchand — aucun frais n&apos;est ajouté ici.</p>
      </section>

      <form onSubmit={onSubmitOrder} className="card space-y-4" noValidate>
        <h2 className="text-lg font-bold">Vos coordonnées et livraison</h2>
        <div>
          <label className="label" htmlFor="shop-name">Nom complet *</label>
          <input id="shop-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
        </div>
        <div>
          <label className="label" htmlFor="shop-phone">Téléphone *</label>
          <input id="shop-phone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+233 …" required />
        </div>
        {isPaystack && (
          <div>
            <label className="label" htmlFor="shop-email">E-mail * (paiement en ligne Paystack)</label>
            <input id="shop-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="vous@exemple.com" required />
          </div>
        )}
        {zones.length > 0 && (
          <div>
            <label className="label" htmlFor="shop-zone">Zone de livraison / retrait</label>
            <select id="shop-zone" className="input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">— Choisir une zone —</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.pickup ? "Retrait sur place" : zone.name} — {formatCurrency(zone.fee, currency as "GHS")}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="shop-address">Adresse / repère</label>
          <input id="shop-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Quartier, rue, repère…" />
        </div>
        <div>
          <button type="button" onClick={captureGps} className="btn-secondary">
            📍 Capturer ma position GPS exacte
          </button>
          {gpsStatus && (
            <p role="status" className="mt-2 text-sm text-neutral-600">
              {gpsStatus}
            </p>
          )}
          <label className="label mt-3" htmlFor="shop-gps">Position GPS (latitude, longitude)</label>
          <input id="shop-gps" className="input" value={gpsText} onChange={(e) => setGpsText(e.target.value)} placeholder="Ex. 5.6037, -0.1870" />
          {gpsText.trim() && parseGpsText(gpsText) && (
            <p className="mt-2 text-sm">
              <a href={googleMapsLink(parseGpsText(gpsText)) ?? "#"} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
                Voir cette position sur Google Maps
              </a>
            </p>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            Si la géolocalisation est refusée, saisissez votre adresse manuellement : la commande reste possible.
          </p>
        </div>

        <fieldset>
          <legend className="label">Mode de paiement</legend>
          <div className="grid gap-2">
            <label className="flex min-h-[52px] items-center gap-3 rounded-xl border border-neutral-200 px-4">
              <input type="radio" name="payment" value="momo" checked={paymentMethod === "momo"} onChange={() => setPaymentMethod("momo")} className="h-5 w-5" />
              <span className="text-sm font-medium">Mobile Money{isPaystack ? " (en ligne, via Paystack)" : " (transfert direct)"}</span>
            </label>
            <label className="flex min-h-[52px] items-center gap-3 rounded-xl border border-neutral-200 px-4">
              <input type="radio" name="payment" value="cash" checked={paymentMethod === "cash"} onChange={() => setPaymentMethod("cash")} className="h-5 w-5" />
              <span className="text-sm font-medium">Espèces à la livraison</span>
            </label>
            <label className="flex min-h-[52px] items-center gap-3 rounded-xl border border-neutral-200 px-4">
              <input type="radio" name="payment" value="card" checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} className="h-5 w-5" />
              <span className="text-sm font-medium">Carte (via la passerelle du marchand)</span>
            </label>
          </div>
        </fieldset>

        <div className="rounded-xl bg-neutral-50 p-4 text-sm" aria-live="polite">
          {isPaystack && (
            <p>
              Paiement en ligne via <strong>Paystack</strong>, directement sur le compte du marchand. La plateforme
              ne détient pas votre argent. Après la commande, vous serez redirigé vers Paystack.
            </p>
          )}
          {(provider === "stripe" || provider === "flutterwave") && (
            <p>
              Le paiement en ligne {provider} est en cours d&apos;intégration pour cette boutique : votre commande
              sera enregistrée en attente et le marchand vous contactera pour confirmer et encaisser.
            </p>
          )}
          {provider === "momo_direct" && (
            <>
              <p className="font-semibold">Instructions de transfert Mobile Money</p>
              {paymentSettings?.momo_number ? (
                <p className="mt-1">
                  Transférez {formatCurrency(subtotal, currency as "GHS")} au {paymentSettings.momo_network ?? "Mobile Money"} :{" "}
                  <strong>{paymentSettings.momo_number}</strong>
                  {paymentSettings.momo_name ? ` (${paymentSettings.momo_name})` : ""}. Le marchand validera ensuite
                  votre paiement et le stock sera déduit.
                </p>
              ) : (
                <p className="mt-1">
                  Aucun numéro Mobile Money n&apos;est configuré par le marchand pour le moment — la commande sera
                  enregistrée en attente et le marchand vous contactera avec ses instructions.
                </p>
              )}
            </>
          )}
          {provider === "cash" && <p>Paiement en espèces à la livraison. Le marchand validera le paiement à la réception.</p>}
          {!provider && (
            <p>Le marchand n&apos;a pas encore configuré son mode d&apos;encaissement. Votre commande sera enregistrée en attente.</p>
          )}
          {paymentMethod === "cash" && provider !== "cash" && (
            <p className="mt-1">Vous avez choisi les espèces : le montant sera encaissé à la livraison.</p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <button type="submit" disabled={submitting || cart.length === 0} className="btn-primary">
          {submitting ? "Enregistrement…" : `Commander — ${formatCurrency(subtotal, currency as "GHS")}`}
        </button>
      </form>
    </div>
  );
}
