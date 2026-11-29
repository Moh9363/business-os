/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Déploiement Cloudflare Pages via @cloudflare/next-on-pages
  // (devDependency, voir package.json) : aucune option spécifique n'est
  // requise, l'adaptateur lit cette configuration telle quelle.
  // Commande de build Pages : `npm run pages:build` (voir README.md).
  //
  // Cache webpack désactivé en production : sans cela, Next.js écrit
  // .next/cache/webpack/*/0.pack (44 à 57 Mio), et Cloudflare Pages
  // refuse tout fichier de plus de 25 Mio lors de la validation des
  // assets quand le répertoire de sortie est analysé. Le build est
  // un peu plus lent, mais aucun pack de cache n'est produit.
  webpack: (config, { dev }) => {
    if (!dev) {
      config.cache = false;
    }
    return config;
  },
  images: {
    // R2 / domaines d'images à ajouter ici quand les URLs réelles seront connues.
    remotePatterns: [],
  },
};

module.exports = nextConfig;
