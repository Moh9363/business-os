/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Déploiement Cloudflare Workers via @opennextjs/cloudflare
  // (voir package.json et open-next.config.ts) : runtime Node.js par
  // défaut, aucune option spécifique n'est requise ici. Turbopack est
  // le bundler par défaut de Next.js 16 : aucune personnalisation
  // webpack n'est conservée (la désactivation du cache webpack ne
  // concernait que l'ancien déploiement Cloudflare Pages).
  images: {
    // R2 / domaines d'images à ajouter ici quand les URLs réelles seront connues.
    remotePatterns: [],
  },
};

module.exports = nextConfig;
