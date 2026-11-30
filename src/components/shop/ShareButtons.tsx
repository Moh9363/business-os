"use client";

// Boutons de partage de la boutique : WhatsApp, Facebook, X et copie du
// lien. Aucun appel API, aucun suivi : de simples liens de partage.

import { useState } from "react";

export function ShareButtons({ shopUrl, shopName }: { shopUrl: string; shopName: string }) {
  const [copied, setCopied] = useState(false);
  const message = `Découvrez ${shopName} : ${shopUrl}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shopUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary"
      >
        Partager sur WhatsApp
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shopUrl)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary"
      >
        Partager sur Facebook
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary"
      >
        Partager sur X
      </a>
      <button type="button" className="btn-secondary" onClick={() => void copyLink()}>
        {copied ? "Lien copié ✓" : "Copier le lien"}
      </button>
    </div>
  );
}
