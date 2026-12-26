import { existsSync } from 'node:fs';

// .env fayli bo'lsa, app modulidan oldin yuklanadi.
if (existsSync('.env')) process.loadEnvFile('.env');
