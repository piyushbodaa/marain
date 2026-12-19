import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Inject strict CSP only into production builds so Vite React Refresh HMR and
// browser dev preview (Ollama localhost) work cleanly during development.
function productionCspPlugin(): Plugin {
  const csp =
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'self' blob: marain-preview:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';";
  return {
    name: 'marain-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<title>',
        `<meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <title>`
      );
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: '../../packages/curriculum/public',
  plugins: [react(), productionCspPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
