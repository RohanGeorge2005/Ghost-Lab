import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["ghost-icon.svg"],
      manifest: {
        name: "GHOSTLAB — Your Digital Workspace",
        short_name: "GHOSTLAB",
        description: "Secure temporary hybrid file sharing & playful developer companion.",
        theme_color: "#FFFDF7",
        background_color: "#FFFDF7",
        display: "standalone",
        icons: [
          {
            src: "ghost-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
      "/ws": {
        target: "ws://localhost:8000",
        ws: true,
      },
    },
  },
});
