"use client";

import { useState } from "react";

export function AdminBusinessActions({
  businessId,
  businessName,
  isSuspended,
}: {
  businessId: string;
  businessName: string;
  isSuspended: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function act(action: "suspend" | "reactivate") {
    if (!window.confirm(`${action === "suspend" ? "Suspendre" : "Réactiver"} « ${businessName} » ?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business_id: businessId, action }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setMessage(data?.error ?? "Action impossible.");
        return;
      }
      window.location.reload();
    } catch {
      setMessage("Action impossible (réseau).");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn-secondary"
        disabled={busy}
        onClick={() => void act(isSuspended ? "reactivate" : "suspend")}
      >
        {busy ? "…" : isSuspended ? "Réactiver" : "Suspendre"}
      </button>
      {message && <p role="status" className="text-xs text-red-700">{message}</p>}
    </div>
  );
}
