import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tanstackStart(), react(), tailwind()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:4281",
      "/socket.io": { target: "http://127.0.0.1:4281", ws: true },
    },
  },
});
