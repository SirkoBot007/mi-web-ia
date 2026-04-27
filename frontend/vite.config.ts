import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  
  return {
    envPrefix: ["VITE_", "REACT_APP_"],
    plugins: [react(), tsconfigPaths()],
    server: {
      port: 3000,
      host: true,
      open: false,
      allowedHosts: true,
      proxy: {
        "/api": {
          target: "http://localhost:8001",
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: "build",
    },
  };
});
