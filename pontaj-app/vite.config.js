import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Bucăţile care se folosesc DOAR la birou primesc un nume previzibil,
        // ca scripts/sw-precache.mjs să le poată lăsa afară din cache-ul
        // offline. pdf.js şi pdf-lib fac împreună ~3 MB; pe telefonul din
        // hală, care nu citeşte şi nu scrie niciodată un PDF, n-au ce căuta.
        manualChunks(id) {
          if (id.includes("pdfjs-dist") || id.includes("pdf-lib")) return "birou-pdf";
          if (id.includes("jsqr")) return "jsQR";
        },
      },
    },
  },
});
