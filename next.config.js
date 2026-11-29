/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Déploiement Cloudflare Pages via @cloudflare/next-on-pages
  // (devDependency, voir package.json) : aucune option spécifique n'est
  // requise, l'adaptateur lit cette configuration telle quelle.
  // Commande de build Pages : `npm run pages:build` (voir README.md).
  images: {
    // R2 / domaines d'images à ajouter ici quand les URLs réelles seront connues.
    remotePatterns: [],
  },
};

module.exports = nextConfig;
