"use client";

import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { formatCurrency } from "@/lib/currency";
import { buildRiderMessage, googleMapsLink, orderItemLabel, whatsappShareLink } from "@/lib/shop-helpers";
import { createClient } from "@/lib/supabase/browser";
import { isLowStock, isOutOfStock, type Category, type Order, type PaymentSettingsPublic, type Product, type ProductVariant, type PublicProduct } from "@/lib/types";
import { productSchema } from "@/lib/validation";

type ProductRow = Product | PublicProduct;

interface CatalogClientProps {
  businessId: string;
  businessName: string;
  currency: string;
  initialProducts: ProductRow[];
  initialCategories: Category[];
  initialOrders: Order[];
  isOwner: boolean;
  configured: boolean;
  paymentSettings: PaymentSettingsPublic | null;
}

const emptyForm = {
  name: "",
  description: "",
  price: "",
  cost_price: "",
  stock_quantity: "0",
  low_stock_threshold: "5",
  image_url: "",
  is_active: true,
  category_id: "",
  publish_to_catalog: false,
};

const emptyVariant = { name: "", price: "", stock_quantity: "0" };

function productHasCost(product: ProductRow): product is Product {
  return "cost_price" in product;
}

const PRODUCT_COLUMNS_OWNER =
  "id, business_id, name, description, price, cost_price, stock_quantity, low_stock_threshold, image_url, is_active, category_id, variants, publish_to_catalog";
const PRODUCT_COLUMNS_PUBLIC =
  "id, business_id, name, description, price, stock_quantity, low_stock_threshold, image_url, is_active, category_id, variants, publish_to_catalog";

export function CatalogClient({
  businessId,
  businessName,
  currency,
  initialProducts,
  initialCategories,
  initialOrders,
  isOwner,
  configured,
  paymentSettings,
}: CatalogClientProps) {
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out" | "inactive" | "catalog">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [variants, setVariants] = useState<typeof emptyVariant[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryMessage, setCategoryMessage] = useState<string | null>(null);

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !(p.description ?? "").toLowerCase().includes(q)) return false;
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) return false;
      if (filter === "low") return isLowStock(p) && !isOutOfStock(p);
      if (filter === "out") return isOutOfStock(p);
      if (filter === "inactive") return !p.is_active;
      if (filter === "catalog") return p.publish_to_catalog;
      return true;
    });
  }, [products, search, filter, categoryFilter]);

  function startEdit(product: ProductRow) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description ?? "",
      price: String(product.price),
      cost_price: productHasCost(product) && product.cost_price != null ? String(product.cost_price) : "",
      stock_quantity: String(product.stock_quantity),
      low_stock_threshold: String(product.low_stock_threshold),
      image_url: product.image_url ?? "",
      is_active: product.is_active,
      category_id: product.category_id ?? "",
      publish_to_catalog: product.publish_to_catalog,
    });
    setVariants(
      product.variants.map((v: ProductVariant) => ({
        name: v.name,
        price: String(v.price),
        stock_quantity: String(v.stock_quantity),
      })),
    );
    setFormError(null);
  }

  function startCreate() {
    setEditingId("new");
    setForm(emptyForm);
    setVariants([]);
    setFormError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setVariants([]);
    setFormError(null);
  }

  async function onSubmitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setMessage(null);
    const parsedVariants = variants
      .filter((v) => v.name.trim() !== "")
      .map((v) => ({
        name: v.name.trim(),
        price: Number(v.price),
        stock_quantity: Number(v.stock_quantity),
      }));
    const parsed = productSchema.safeParse({
      name: form.name,
      description: form.description,
      price: Number(form.price),
      cost_price: isOwner && form.cost_price !== "" ? Number(form.cost_price) : null,
      stock_quantity: Number(form.stock_quantity),
      low_stock_threshold: Number(form.low_stock_threshold),
      image_url: form.image_url,
      is_active: form.is_active,
      category_id: form.category_id === "" ? null : form.category_id,
      variants: parsedVariants,
      publish_to_catalog: form.publish_to_catalog,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Données invalides.");
      return;
    }
    const values = parsed.data;
    setSaving(true);
    try {
      if (!configured) {
        if (editingId === "new") {
          const created: Product = {
            id: `exemple-${Date.now()}`,
            business_id: businessId,
            name: values.name,
            description: values.description || null,
            price: values.price,
            cost_price: isOwner ? values.cost_price ?? null : null,
            stock_quantity: values.stock_quantity,
            low_stock_threshold: values.low_stock_threshold,
            image_url: values.image_url || null,
            is_active: values.is_active,
            category_id: values.category_id ?? null,
            variants: values.variants ?? [],
            publish_to_catalog: values.publish_to_catalog ?? false,
          };
          setProducts((prev) => [created, ...prev]);
          setMessage("Produit ajouté en mode Exemple uniquement — il ne sera pas enregistré sans Supabase.");
        } else if (editingId) {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === editingId
                ? {
                    ...p,
                    name: values.name,
                    description: values.description || null,
                    price: values.price,
                    stock_quantity: values.stock_quantity,
                    low_stock_threshold: values.low_stock_threshold,
                    image_url: values.image_url || null,
                    is_active: values.is_active,
                    category_id: values.category_id ?? null,
                    variants: values.variants ?? [],
                    publish_to_catalog: values.publish_to_catalog ?? false,
                    ...(productHasCost(p) && isOwner ? { cost_price: values.cost_price ?? null } : {}),
                  }
                : p,
            ),
          );
          setMessage("Produit modifié en mode Exemple uniquement — la modification ne sera pas enregistrée sans Supabase.");
        }
        cancelEdit();
        return;
      }
      const supabase = createClient();
      const payload = {
        business_id: businessId,
        name: values.name,
        description: values.description || null,
        price: values.price,
        ...(isOwner ? { cost_price: values.cost_price ?? null } : {}),
        stock_quantity: values.stock_quantity,
        low_stock_threshold: values.low_stock_threshold,
        image_url: values.image_url || null,
        is_active: values.is_active,
        category_id: values.category_id ?? null,
        variants: values.variants ?? [],
        publish_to_catalog: values.publish_to_catalog ?? false,
      };
      const columns = isOwner ? PRODUCT_COLUMNS_OWNER : PRODUCT_COLUMNS_PUBLIC;
      if (editingId === "new") {
        const { data, error } = await supabase.from("products").insert(payload).select(columns).single();
        if (error) throw new Error(error.message);
        if (data) setProducts((prev) => [data as unknown as ProductRow, ...prev]);
        setMessage("Produit ajouté.");
      } else if (editingId) {
        const { data, error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingId)
          .eq("business_id", businessId)
          .select(columns)
          .single();
        if (error) throw new Error(error.message);
        if (data) setProducts((prev) => prev.map((p) => (p.id === editingId ? (data as unknown as ProductRow) : p)));
        setMessage("Produit mis à jour.");
      }
      cancelEdit();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(product: ProductRow) {
    if (!isOwner) return;
    if (!window.confirm(`Supprimer « ${product.name} » ? Cette action est définitive.`)) return;
    if (!configured) {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setMessage("Produit supprimé en mode Exemple uniquement.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("products").delete().eq("id", product.id).eq("business_id", businessId);
    if (error) {
      setMessage(`Suppression impossible : ${error.message}`);
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    setMessage("Produit supprimé.");
  }

  async function onCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCategoryMessage(null);
    if (!configured) {
      setCategoryMessage("Supabase n'est pas configuré : la catégorie ne sera pas enregistrée.");
      return;
    }
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName }),
      });
      const data = (await res.json()) as { category?: Category; error?: string };
      if (!res.ok) {
        setCategoryMessage(data.error ?? "Création impossible.");
        return;
      }
      if (data.category) setCategories((prev) => [...prev, data.category as Category]);
      setNewCategoryName("");
      setCategoryMessage("Catégorie ajoutée.");
    } catch {
      setCategoryMessage("Création impossible (réseau).");
    }
  }

  async function onDeleteCategory(category: Category) {
    if (!window.confirm(`Supprimer la catégorie « ${category.name} » ? Les produits garderont leur prix, sans catégorie.`)) return;
    if (!configured) {
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      return;
    }
    try {
      const res = await fetch("/api/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setCategoryMessage(data.error ?? "Suppression impossible.");
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      setProducts((prev) => prev.map((p) => (p.category_id === category.id ? { ...p, category_id: null } : p)));
      setCategoryMessage("Catégorie supprimée.");
    } catch {
      setCategoryMessage("Suppression impossible (réseau).");
    }
  }

  async function validatePayment(order: Order) {
    setValidatingId(order.id);
    setMessage(null);
    try {
      if (!configured) {
        setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
        setProducts((prev) =>
          prev.map((p) => {
            const item = order.items.find((i) => i.product_id === p.id);
            if (!item) return p;
            return { ...p, stock_quantity: Math.max(0, p.stock_quantity - item.quantity) };
          }),
        );
        setMessage(
          "Paiement validé en mode Exemple : le stock a été déduit localement. En production, c'est le trigger SQL qui déduit le stock.",
        );
        return;
      }
      const supabase = createClient();
      const { error } = await supabase
        .from("orders")
        .update({ payment_status: "paid" })
        .eq("id", order.id)
        .eq("business_id", businessId);
      if (error) throw new Error(error.message);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" as const } : o)));
      const { data } = await supabase
        .from("products")
        .select("id, stock_quantity")
        .eq("business_id", businessId);
      if (data) {
        const byId = new Map((data as { id: string; stock_quantity: number }[]).map((r) => [r.id, r.stock_quantity]));
        setProducts((prev) => prev.map((p) => (byId.has(p.id) ? { ...p, stock_quantity: byId.get(p.id) ?? p.stock_quantity } : p)));
      }
      setMessage("Paiement validé — le stock a été déduit par le trigger SQL.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Validation impossible.");
    } finally {
      setValidatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-label="Catégories" className="card space-y-3">
        <h2 className="text-lg font-bold">Catégories</h2>
        <p className="text-sm text-neutral-600">
          Les catégories organisent votre boutique et le catalogue central. Un produit sans catégorie reste vendable.
        </p>
        <form onSubmit={onCreateCategory} className="flex flex-col gap-3 sm:flex-row">
          <input
            aria-label="Nom de la nouvelle catégorie"
            className="input sm:flex-1"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Ex. Vêtements, Beauté, Épicerie…"
            required
          />
          <button type="submit" className="btn-secondary">Ajouter la catégorie</button>
        </form>
        {categoryMessage && <p role="status" className="text-sm text-neutral-600">{categoryMessage}</p>}
        {categories.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <li key={category.id} className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1.5 text-sm">
                {category.name}
                {isOwner && (
                  <button type="button" aria-label={`Supprimer ${category.name}`} className="font-bold text-red-700" onClick={() => void onDeleteCategory(category)}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Produits" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Produits</h2>
            <p className="text-sm text-neutral-600">
              {isOwner
                ? "Vous êtes owner : le prix d'achat (cost_price) est visible ici et nulle part ailleurs."
                : "Le prix d'achat est masqué pour votre rôle."}
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={startCreate}>
            Ajouter un produit
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            aria-label="Rechercher un produit"
            placeholder="Rechercher un produit…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input sm:flex-1"
          />
          <select aria-label="Filtrer par catégorie" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input sm:w-56">
            <option value="all">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select aria-label="Filtrer les produits" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="input sm:w-56">
            <option value="all">Tous les produits</option>
            <option value="low">Stock bas</option>
            <option value="out">Rupture de stock</option>
            <option value="inactive">Inactifs</option>
            <option value="catalog">Publiés au catalogue central</option>
          </select>
        </div>

        {message && (
          <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">
            {message}
          </p>
        )}

        {editingId && (
          <form onSubmit={onSubmitProduct} className="card space-y-4" noValidate>
            <h3 className="text-base font-semibold">{editingId === "new" ? "Nouveau produit" : "Modifier le produit"}</h3>
            <div>
              <label className="label" htmlFor="product-name">Nom *</label>
              <input id="product-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="product-description">Description</label>
              <textarea id="product-description" rows={3} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="product-category">Catégorie</label>
              <select id="product-category" className="input" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Sans catégorie</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="product-price">Prix de vente ({currency}) *</label>
                <input id="product-price" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              </div>
              {isOwner && (
                <div>
                  <label className="label" htmlFor="product-cost">Prix d&apos;achat caché ({currency})</label>
                  <input id="product-cost" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} placeholder="Owner uniquement" />
                </div>
              )}
              <div>
                <label className="label" htmlFor="product-stock">Stock *</label>
                <input id="product-stock" type="number" min="0" step="1" inputMode="numeric" className="input" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} required />
              </div>
              <div>
                <label className="label" htmlFor="product-threshold">Seuil d&apos;alerte stock</label>
                <input id="product-threshold" type="number" min="0" step="1" inputMode="numeric" className="input" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="product-image">URL de la photo (l&apos;envoi d&apos;images n&apos;est pas encore branché)</label>
              <input id="product-image" type="url" className="input" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" />
            </div>

            <fieldset className="space-y-3">
              <legend className="label">Variantes simples (facultatif)</legend>
              <p className="text-sm text-neutral-600">
                Exemple : taille, parfum, format. Chaque variante a son prix et son stock. L&apos;acheteur choisit sur la vitrine.
              </p>
              {variants.map((variant, index) => (
                <div key={index} className="grid grid-cols-[1fr_90px_80px_auto] gap-2">
                  <input aria-label="Nom de la variante" className="input" value={variant.name} onChange={(e) => setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, name: e.target.value } : v)))} placeholder="Nom" />
                  <input aria-label="Prix de la variante" type="number" min="0" step="0.01" className="input" value={variant.price} onChange={(e) => setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, price: e.target.value } : v)))} placeholder="Prix" />
                  <input aria-label="Stock de la variante" type="number" min="0" step="1" className="input" value={variant.stock_quantity} onChange={(e) => setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, stock_quantity: e.target.value } : v)))} placeholder="Stock" />
                  <button type="button" aria-label="Retirer cette variante" className="btn-secondary" onClick={() => setVariants((prev) => prev.filter((_, i) => i !== index))}>
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="btn-secondary" onClick={() => setVariants((prev) => [...prev, { ...emptyVariant }])}>
                Ajouter une variante
              </button>
            </fieldset>

            <label className="flex min-h-[48px] items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-5 w-5" />
              Produit actif (visible dans la boutique)
            </label>
            <label className="flex min-h-[48px] items-start gap-3 text-sm font-medium">
              <input type="checkbox" checked={form.publish_to_catalog} onChange={(e) => setForm({ ...form, publish_to_catalog: e.target.checked })} className="mt-1 h-5 w-5" />
              <span>
                Publier ce produit au catalogue central (/catalogue)
                <span className="block font-normal text-neutral-600">
                  Volontaire, retirable à tout moment. Le produit reste dans votre boutique dans tous les cas.
                </span>
              </span>
            </label>
            {formError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {formError}
              </p>
            )}
            <div className="flex gap-3">
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? "Enregistrement…" : "Enregistrer"}
              </button>
              <button type="button" className="btn-secondary flex-1" onClick={cancelEdit}>
                Annuler
              </button>
            </div>
          </form>
        )}

        {filtered.length === 0 ? (
          <div className="card text-center">
            <p className="text-sm text-neutral-600">Aucun produit ne correspond à ce filtre.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {filtered.map((product) => (
              <li key={product.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{product.name}</p>
                    {product.description && <p className="mt-1 text-sm text-neutral-600">{product.description}</p>}
                    <p className="mt-1 text-sm">
                      <span className="font-semibold">{formatCurrency(product.price, currency as "GHS")}</span>
                      {isOwner && productHasCost(product) && product.cost_price != null && (
                        <span className="ml-2 text-neutral-500">Achat : {formatCurrency(product.cost_price, currency as "GHS")}</span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-neutral-600">
                      {product.category_id && categoryNameById.get(product.category_id) && (
                        <span>Catégorie : {categoryNameById.get(product.category_id)} — </span>
                      )}
                      Stock : {product.stock_quantity} — seuil : {product.low_stock_threshold}
                      {product.variants.length > 0 && (
                        <span> — Variantes : {product.variants.map((v) => `${v.name} (${formatCurrency(v.price, currency as "GHS")}, ${v.stock_quantity})`).join(", ")}</span>
                      )}
                      {isOutOfStock(product) && (
                        <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Rupture</span>
                      )}
                      {!isOutOfStock(product) && isLowStock(product) && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Stock bas</span>
                      )}
                      {!product.is_active && (
                        <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">Inactif</span>
                      )}
                      {product.publish_to_catalog && (
                        <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">Catalogue central</span>
                      )}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary" onClick={() => startEdit(product)}>
                      Modifier
                    </button>
                    {isOwner && (
                      <button type="button" className="btn-secondary" onClick={() => void onDelete(product)}>
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Commandes" className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Commandes</h2>
          <p className="text-sm text-neutral-600">
            Mode d&apos;encaissement configuré :{" "}
            {paymentSettings?.provider
              ? paymentSettings.provider === "momo_direct"
                ? "Mobile Money direct / Cash — validation manuelle"
                : paymentSettings.provider === "cash"
                  ? "Cash — validation manuelle"
                  : paymentSettings.provider === "paystack"
                    ? "Paystack — paiement en ligne vérifié par webhook"
                    : `${paymentSettings.provider} — intégration à venir, validation manuelle pour l'instant`
              : "non configuré — à définir dans Paramètres > Paiements."}
          </p>
        </div>
        {orders.length === 0 ? (
          <div className="card text-center">
            <p className="text-sm text-neutral-600">Aucune commande pour le moment.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => {
              const maps = googleMapsLink(order.customer_gps);
              return (
                <li key={order.id} className="card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {order.order_number} — {order.customer_name}
                      </p>
                      <p className="text-sm text-neutral-600">
                        Boutique en ligne · {order.payment_method} ·{" "}
                        {order.payment_status === "paid" ? "Payé" : order.payment_status === "failed" ? "Échec" : "En attente"}
                      </p>
                      <ul className="mt-2 space-y-1 text-sm">
                        {order.items.map((item, i) => (
                          <li key={i}>
                            {orderItemLabel(item)} × {item.quantity} — {formatCurrency(item.unit_price * item.quantity, currency as "GHS")}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 font-semibold">Total : {formatCurrency(order.total_amount, currency as "GHS")}</p>
                      {order.customer_phone && <p className="text-sm text-neutral-600">Tél. : {order.customer_phone}</p>}
                      {order.delivery_location && <p className="text-sm text-neutral-600">Adresse : {order.delivery_location}</p>}
                      {maps && (
                        <a href={maps} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-700 underline">
                          Ouvrir la position GPS sur Google Maps
                        </a>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {order.payment_status === "pending" && (order.payment_method === "momo" || order.payment_method === "cash") && (
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={validatingId === order.id}
                          onClick={() => void validatePayment(order)}
                        >
                          {validatingId === order.id ? "Validation…" : "Valider le paiement"}
                        </button>
                      )}
                      <a
                        href={whatsappShareLink(buildRiderMessage(order, businessName, currency))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                      >
                        Envoyer au livreur (WhatsApp)
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
