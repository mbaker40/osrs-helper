import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Loads server/.env when it exists. Import this before anything that reads process.env at
 * module load (sources/http.ts does). Variables already set in the environment win.
 */
const path = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(path)) process.loadEnvFile(path);
