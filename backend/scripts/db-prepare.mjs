import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const dbUrl = (process.env.DATABASE_URL || '').trim();
const isPostgres = /^postgres(ql)?:\/\//i.test(dbUrl);
const targetProvider = isPostgres ? 'postgresql' : 'sqlite';

const schemaPath = path.resolve(process.cwd(), 'prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

const providerRegex = /(datasource\s+db\s*\{[\s\S]*?provider\s*=\s*")([^"]+)(")/m;
const match = schema.match(providerRegex);

let providerChanged = false;
if (match && match[2] !== targetProvider) {
  console.log(`[db-prepare] Switching Prisma datasource provider: ${match[2]} -> ${targetProvider}`);
  schema = schema.replace(providerRegex, `$1${targetProvider}$3`);
  fs.writeFileSync(schemaPath, schema, 'utf8');
  providerChanged = true;
}

if (providerChanged) {
  console.log('[db-prepare] Regenerating Prisma Client for', targetProvider);
  execSync('npx prisma generate', { stdio: 'inherit' });
}

console.log('[db-prepare] Pushing Prisma schema...');
execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });

const compiledSeedPath = path.resolve(process.cwd(), 'dist/prisma/seed.js');
if (fs.existsSync(compiledSeedPath)) {
  console.log('[db-prepare] Checking if initial seed is needed...');
  execSync('node dist/prisma/seed.js --if-empty', { stdio: 'inherit' });
}
