"use client";

// Scanner QR à l'entrée. La décision est TOUJOURS serveur
// (/api/tickets/scan) : vert = valide (marqué scanné en base),
// rouge = déjà scanné (heure du premier scan) ou invalide.
// Caméra via html5-qrcode (import dynamique, navigateur uniquement),
// avec repli explicite par saisie manuelle du code.

import { useEffect, useRef, useState } from "react";
import { extractQrToken } from "@/lib/shop-helpers";
import { formatCurrency } from "@/lib/currency";
import type { Ticket } from "@/lib/types";

type ScanStatus = "valid" | "already_scanned" | "invalid";

interface ScanTicketInfo {
  buyer_name: string;
  ticket_type: string;
  amount_paid: number;
  scanned_at: string | null;
}

interface ScanResult {
  status: ScanStatus;
  ticket: ScanTicketInfo | null;
  message: string;
}

interface ScannerClientProps {
  businessId: string;
  currency: string;
  demo: boolean;
  demoTickets: Ticket[];
}

export function ScannerClient({ businessId, currency, demo, demoTickets }: ScannerClientProps) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [demoScannedAt, setDemoScannedAt] = useState<Record<string, string>>({});
  const scannerRef = useRef<{ clear: () => Promise<void> } | null>(null);

  useEffect(() => {
    return () => {
      // Nettoyage : arrêt de la caméra au démontage.
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => undefined);
        scannerRef.current = null;
      }
    };
  }, []);

  async function verify(raw: string) {
    const qrToken = extractQrToken(raw);
    if (!qrToken) {
      setError("Saisissez ou scannez un code de billet.");
      return;
    }
    setError(null);
    setResult(null);
    setVerifying(true);
    try {
      if (demo) {
        const ticket = demoTickets.find((t) => t.qr_token === qrToken);
        if (!ticket) {
          setResult({ status: "invalid", ticket: null, message: "Billet invalide : ce code ne correspond à aucun billet d'exemple." });
          return;
        }
        const alreadyAt = ticket.scanned_at ?? demoScannedAt[ticket.qr_token] ?? null;
        if (ticket.is_scanned || alreadyAt) {
          setResult({
            status: "already_scanned",
            ticket: {
              buyer_name: ticket.buyer_name,
              ticket_type: ticket.ticket_type,
              amount_paid: ticket.amount_paid,
              scanned_at: alreadyAt,
            },
            message: "Billet déjà scanné (exemple).",
          });
          return;
        }
        const now = new Date().toISOString();
        setDemoScannedAt((prev) => ({ ...prev, [ticket.qr_token]: now }));
        setResult({
          status: "valid",
          ticket: {
            buyer_name: ticket.buyer_name,
            ticket_type: ticket.ticket_type,
            amount_paid: ticket.amount_paid,
            scanned_at: now,
          },
          message: "Billet valide (exemple) — entrée autorisée. Non enregistré en base en mode démo.",
        });
        return;
      }

      const res = await fetch("/api/tickets/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business_id: businessId, qr_token: qrToken }),
      });
      const data = (await res.json()) as { error?: string; status?: ScanStatus; ticket?: ScanTicketInfo | null; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Vérification impossible.");
        return;
      }
      setResult({
        status: data.status ?? "invalid",
        ticket: data.ticket ?? null,
        message: data.message ?? "",
      });
    } catch {
      setError("Vérification impossible (réseau). Réessayez.");
    } finally {
      setVerifying(false);
    }
  }

  async function startCamera() {
    setCameraError(null);
    setError(null);
    try {
      const { Html5QrcodeScanner } = await import("html5-qrcode");
      setCameraActive(true);
      const scanner = new Html5QrcodeScanner(
        "qr-reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false,
      );
      scannerRef.current = scanner as unknown as { clear: () => Promise<void> };
      await scanner.render(
        (decodedText: string) => {
          void (async () => {
            try {
              await scanner.clear();
            } catch {
              // La caméra est déjà arrêtée.
            }
            scannerRef.current = null;
            setCameraActive(false);
            await verify(decodedText);
          })();
        },
        () => {
          // Erreurs de lecture courantes (pas de QR dans le cadre) : ignorées.
        },
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `La caméra n'a pas pu démarrer : ${err.message}. Utilisez la saisie manuelle ci-dessous.`
          : "La caméra n'a pas pu démarrer. Utilisez la saisie manuelle ci-dessous.",
      );
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.clear();
      } catch {
        // Ignoré : la caméra est déjà arrêtée.
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  return (
    <div className="space-y-4">
      {demo && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Mode démo (exemple) : les billets d&apos;exemple sont vérifiés localement, rien n&apos;est enregistré en base.
          Codes d&apos;exemple : <span className="font-mono">exemple-billet-valide-001</span> (valide) et{" "}
          <span className="font-mono">exemple-billet-scanne-002</span> (déjà scanné).
        </p>
      )}

      <section className="card space-y-3">
        <h2 className="text-base font-semibold">Scanner avec la caméra</h2>
        <div id="qr-reader" className="overflow-hidden rounded-2xl" />
        {cameraError && (
          <p role="alert" className="text-sm text-red-700">
            {cameraError}
          </p>
        )}
        {!cameraActive ? (
          <button type="button" className="btn-primary" onClick={() => void startCamera()}>
            Activer la caméra
          </button>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => void stopCamera()}>
            Arrêter la caméra
          </button>
        )}
        <p className="text-xs text-neutral-500">
          Autorisez l&apos;accès à la caméra quand le navigateur le demande. Si la caméra ne démarre pas, utilisez la saisie manuelle ci-dessous.
        </p>
      </section>

      <form
        className="card space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(input);
        }}
      >
        <label className="label" htmlFor="scan-code">Code du billet (ou lien du billet)</label>
        <input
          id="scan-code"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex. code du billet ou https://…/tickets/…"
          className="input font-mono"
          autoComplete="off"
        />
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary" disabled={verifying}>
          {verifying ? "Vérification…" : "Vérifier le billet"}
        </button>
      </form>

      {verifying && <p className="text-center text-sm text-neutral-600">Vérification en cours…</p>}

      {result && (
        <div
          role="status"
          className={`rounded-2xl border p-6 text-center ${
            result.status === "valid"
              ? "border-green-400 bg-green-50 text-green-900"
              : "border-red-400 bg-red-50 text-red-900"
          }`}
        >
          <p className="text-3xl font-bold">
            {result.status === "valid" ? "✓ BILLET VALIDE" : result.status === "already_scanned" ? "✕ DÉJÀ SCANNÉ" : "✕ BILLET INVALIDE"}
          </p>
          <p className="mt-2 text-sm">{result.message}</p>
          {result.ticket && (
            <dl className="mx-auto mt-4 max-w-xs space-y-1 text-left text-sm">
              <div className="flex justify-between"><dt>Acheteur</dt><dd className="font-semibold">{result.ticket.buyer_name}</dd></div>
              <div className="flex justify-between"><dt>Catégorie</dt><dd className="font-semibold">{result.ticket.ticket_type}</dd></div>
              <div className="flex justify-between"><dt>Montant</dt><dd className="font-semibold">{formatCurrency(result.ticket.amount_paid, currency as "GHS")}</dd></div>
              {result.ticket.scanned_at && (
                <div className="flex justify-between"><dt>Scanné le</dt><dd className="font-semibold">{new Date(result.ticket.scanned_at).toLocaleString("fr-FR")}</dd></div>
              )}
            </dl>
          )}
          <button
            type="button"
            className="btn-secondary mt-5"
            onClick={() => {
              setResult(null);
              setInput("");
            }}
          >
            Scanner un autre billet
          </button>
        </div>
      )}
    </div>
  );
}
