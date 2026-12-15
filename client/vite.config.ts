import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The GraphQL server runs on :4000; proxying keeps the client free of CORS setup.
// Vite's default appType ('spa') serves index.html for deep links such as /skills/mining.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/graphql': 'http://localhost:4000' },
  },
  // tokens.test.ts reads tokens.css as text; without this Vitest stubs CSS imports as empty.
  test: { css: true },
});
