import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Configuration OpenNext Cloudflare par défaut : caches incrémentaux
// « dummy » (aucun ISR / PPR / composant en cache dans cette application,
// aucune liaison R2 n'est donc requise). Si la mise en cache Cloudflare
// (R2 / KV) est ajoutée plus tard, elle se configurera ici et dans
// wrangler.toml, après validation.
export default defineCloudflareConfig({});
