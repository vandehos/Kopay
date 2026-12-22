import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Per @anomaorg/anoma-app-sdk README: arm-bindings locates its WASM binary
  // relative to import.meta.url; Vite dev pre-bundling would break that path.
  optimizeDeps: { exclude: ["@anomaorg/arm-bindings"] },
});
