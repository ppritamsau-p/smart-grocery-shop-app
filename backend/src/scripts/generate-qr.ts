import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function getArgUrl(): string {
  const idx = process.argv.findIndex((arg) => arg === '--url' || arg === '-u');
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  const eqArg = process.argv.find((arg) => arg.startsWith('--url='));
  if (eqArg) {
    return eqArg.slice('--url='.length).trim();
  }
  return (process.env.LIVE_WEBSITE_URL || '').trim();
}

async function main() {
  const urlString = getArgUrl();
  if (!urlString) {
    console.error(
      'Error: No live website URL provided.\n' +
        'Usage: npm run generate-qr -- --url https://your-live-shop.pages.dev\n' +
        'Or set LIVE_WEBSITE_URL in backend/.env',
    );
    process.exit(1);
  }

  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    console.error(`Error: Invalid URL "${urlString}". Must be a full http:// or https:// URL.`);
    return process.exit(1);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    console.error('Error: URL must begin with http:// or https://');
    process.exit(1);
  }

  const outDir = path.resolve(__dirname, '../../../exports/qr');
  fs.mkdirSync(outDir, { recursive: true });

  const pngPath = path.join(outDir, 'shop-qr-code.png');
  const svgPath = path.join(outDir, 'shop-qr-code.svg');

  await QRCode.toFile(pngPath, parsed.toString(), {
    width: 1024,
    margin: 2,
    color: { dark: '#14532D', light: '#FFFFFF' },
  });

  const svgContent = await QRCode.toString(parsed.toString(), {
    type: 'svg',
    width: 512,
    margin: 2,
    color: { dark: '#14532D', light: '#FFFFFF' },
  });
  fs.writeFileSync(svgPath, svgContent, 'utf8');

  console.log(`QR codes generated for ${parsed.toString()}:`);
  console.log(`- PNG: ${pngPath}`);
  console.log(`- SVG: ${svgPath}`);
}

main().catch((err) => {
  console.error('Failed to generate QR codes:', err);
  process.exit(1);
});
