import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The GraphQL server runs on :4000; proxying keeps the client free of CORS setup.
// Vite's default appType ('spa') serves index.html for deep links such as /skills/mining.
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // React and Apollo get their own chunks: the entry stays under Vite's 500 kB warning,
        // and a deploy that only changes app code leaves them cached. Mantine stays with the
        // code that uses it; a Mantine group would also pull components that only lazy pages
        // use (Select, charts) into the first load.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
              priority: 30,
            },
            {
              name: 'apollo',
              test: /[\\/]node_modules[\\/](@apollo|@wry|graphql|optimism|rxjs|ts-invariant|tslib)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: { '/graphql': 'http://localhost:4000' },
  },
  // tokens.test.ts reads tokens.css as text; without this Vitest stubs CSS imports as empty.
  test: { css: true },
});
