import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The GraphQL server runs on :4000; proxying keeps the client free of CORS setup.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/graphql': 'http://localhost:4000' },
  },
});
