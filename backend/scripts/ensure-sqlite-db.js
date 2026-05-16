import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const databasePath = resolve(__dirname, '../prisma/dev.db');

if (!existsSync(databasePath)) {
  mkdirSync(dirname(databasePath), { recursive: true });
  writeFileSync(databasePath, '');
}
