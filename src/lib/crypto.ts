// Chiffrement AES-GCM via Web Crypto (crypto.subtle) — compatible Web Crypto (Node.js et Workers).
// Utilisé pour chiffrer les clés secrètes des passerelles marchands (BYOG)
// avant stockage dans payment_settings.encrypted_secret_key.
// La clé n'est JAMAIS stockée en clair : elle vient de ENCRYPTION_KEY (env serveur).

function getEncryptionSecret(): string {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) {
    throw new Error(
      "ENCRYPTION_KEY manquante : définissez-la dans .env.local (voir .env.example).",
    );
  }
  return secret;
}

async function deriveKey(): Promise<CryptoKey> {
  const secret = getEncryptionSecret();
  // Dérivation déterministe : SHA-256 du secret -> clé AES-256-GCM.
  // Le secret doit être long et aléatoire (openssl rand -base64 32).
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Chiffre une chaîne et renvoie `iv_base64:ciphertext_base64`.
 * Un IV aléatoire de 12 octets est généré à chaque appel.
 */
export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await deriveKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return `${toBase64(iv)}:${toBase64(new Uint8Array(ciphertext))}`;
}

/** Déchiffre une valeur produite par encryptSecret(). */
export async function decryptSecret(payload: string): Promise<string> {
  const [ivPart, cipherPart] = payload.split(":");
  if (!ivPart || !cipherPart) {
    throw new Error("Format de secret chiffré invalide.");
  }
  const key = await deriveKey();
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivPart) as BufferSource },
    key,
    fromBase64(cipherPart) as BufferSource,
  );
  return new TextDecoder().decode(decrypted);
}
