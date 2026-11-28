import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import archiver from 'archiver';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../..');
const zipOutputPath = path.join(projectRoot, 'Grocery-Shop.zip');

const EXCLUDED_NAMES = new Set([
  'node_modules',
  'dist',
  '.env',
  '.env.local',
  '.env.production',
  'Grocery-Shop.zip',
  '.git',
  'exports',
]);

function shouldExclude(entryPath: string): boolean {
  const rel = path.relative(projectRoot, entryPath);
  if (!rel) return false;
  const parts = rel.split(path.sep);
  if (parts.some((p) => EXCLUDED_NAMES.has(p) || p.endsWith('.log'))) {
    return true;
  }
  // Keep .env.example, exclude any .env.* secrets
  const base = path.basename(entryPath);
  if (base.startsWith('.env') && base !== '.env.example') {
    return true;
  }
  // Exclude uploaded runtime user files except .gitkeep
  if (
    parts[0] === 'backend' &&
    parts[1] === 'uploads' &&
    parts.length > 2 &&
    base !== '.gitkeep'
  ) {
    return true;
  }
  return false;
}

function addDirectoryRecursive(archive: archiver.Archiver, dirPath: string) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (shouldExclude(fullPath)) continue;

    const relPath = path.relative(projectRoot, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      addDirectoryRecursive(archive, fullPath);
    } else if (entry.isFile()) {
      archive.file(fullPath, { name: relPath });
    }
  }
}

async function main() {
  if (fs.existsSync(zipOutputPath)) {
    fs.unlinkSync(zipOutputPath);
  }

  const output = fs.createWriteStream(zipOutputPath);
  const archive = archiver('zip', { zlib: { level: 9 } });

  const finished = new Promise<void>((resolve, reject) => {
    output.on('close', () => resolve());
    archive.on('error', reject);
  });

  archive.pipe(output);
  addDirectoryRecursive(archive, projectRoot);
  await archive.finalize();
  await finished;

  const stats = fs.statSync(zipOutputPath);
  console.log(`Created ${zipOutputPath} (${(stats.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('ZIP creation failed:', err);
  process.exit(1);
});
