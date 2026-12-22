import { defineConfig } from "vite";
import { generatorConfig } from "3d-generator/vite";

export default defineConfig(generatorConfig({
  worker: { format: "es" },
  optimizeDeps: { exclude: ["manifold-3d"] },
}));
