import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  server: { port: 5174, host: true },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "Pop-it",
        short_name: "Pop-it",
        description: "Detská hra: poskladaj pop-it a popni bodky.",
        theme_color: "#FFF6E8",
        background_color: "#FFF6E8",
        display: "standalone",
        orientation: "portrait",
        lang: "sk",
        start_url: "/",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
});
