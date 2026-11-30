import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Identité « Business OS » : vert profond (confiance, commerce),
        // encre presque noire verdâtre, ambre pour les accents d'action.
        brand: {
          50: "#eefbf3",
          100: "#d7f4e0",
          200: "#b3e6c4",
          300: "#86efac",
          400: "#22c55e",
          500: "#16a34a",
          600: "#15803d",
          700: "#166534",
          800: "#14532d",
          900: "#0f3d22",
        },
        ink: {
          900: "#0f1f16",
          700: "#33463a",
          500: "#5b6f62",
        },
        accent: {
          50: "#fffbeb",
          100: "#fef3c7",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
        // Jetons Figma « danger » et « success » (mêmes valeurs que les
        // pastilles existantes, nommés pour les composants partagés).
        danger: "#dc2626",
        success: "#15803d",
        surface: "#f7f8f7",
      },
      fontFamily: {
        // Pile système : aucun téléchargement de police, rendu rapide
        // sur 3G/4G et sur le Edge Runtime Cloudflare.
        sans: [
          "ui-sans-system",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgb(15 31 22 / 0.06), 0 8px 24px -12px rgb(15 31 22 / 0.18)",
        lift: "0 2px 4px rgb(15 31 22 / 0.06), 0 16px 32px -12px rgb(15 31 22 / 0.24)",
      },
    },
  },
  plugins: [],
};

export default config;
