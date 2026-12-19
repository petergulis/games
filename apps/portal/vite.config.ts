import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  server: { port: 5173, host: true },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/apple-touch-icon.png"],
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,woff2,ico}"],
      },
      manifest: {
        name: "Pop-it",
        short_name: "Pop-it",
        description: "Rodinná hra Pop-it pre deti od 3 do 6 rokov.",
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
