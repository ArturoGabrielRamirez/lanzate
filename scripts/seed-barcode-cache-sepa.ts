/**
 * Seed barcode cache from SEPA (Precios Claros) dataset.
 *
 * SEPA is an Argentine government open dataset (~70K+ products from supermarkets).
 * It provides EAN barcode, product name, brand and presentation — no images.
 *
 * Usage: bun run scripts/seed-barcode-cache-sepa.ts
 *
 * The upsert uses skipDuplicates so it's safe to run multiple times.
 * Existing entries are NOT overwritten — run with --overwrite to force.
 */

import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import { unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SEPA_ZIP_URL = 'https://datos.produccion.gob.ar/dataset/sepa-precios/archivo/84f74beb-6534-41ee-a21b-e7c47f6c4ed6';
const CSV_FILENAME = 'productos.csv';
const BATCH_SIZE = 500;
const LOG_EVERY = 5000;

interface SepaRow {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  // If string is all-uppercase, convert to title case
  if (str === str.toUpperCase() && str.length > 3) {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }
  return str;
}

function parseSepaRow(line: string, headers: string[]): SepaRow | null {
  const fields = line.split('|');
  if (fields.length < headers.length) return null;

  const get = (col: string) => fields[headers.indexOf(col)]?.trim() ?? '';

  const barcode = get('id_producto');
  const name = get('descripcion');

  // Skip rows with invalid barcode or empty name
  if (!barcode || !/^\d{8,14}$/.test(barcode)) return null;
  if (!name) return null;

  const brand = get('marca') || null;
  const quantity = get('presentacion') || null;

  return {
    barcode,
    name: capitalizeFirst(name),
    brand: brand ? capitalizeFirst(brand) : null,
    quantity,
  };
}

async function downloadAndExtract(): Promise<string> {
  console.log('Downloading SEPA dataset...');

  const zipPath = join(tmpdir(), 'sepa-precios.zip');
  const extractDir = join(tmpdir(), 'sepa-precios');

  // Download ZIP
  const res = await fetch(SEPA_ZIP_URL);
  if (!res.ok) throw new Error(`Failed to download SEPA ZIP: ${res.status} ${res.statusText}`);
  const buffer = await res.arrayBuffer();
  await writeFile(zipPath, Buffer.from(buffer));
  console.log(`Downloaded ${(buffer.byteLength / 1024 / 1024).toFixed(1)} MB`);

  // Extract using Bun's built-in shell
  const { $ } = await import('bun');
  await $`mkdir -p ${extractDir} && unzip -o ${zipPath} -d ${extractDir}`;

  // Find the CSV file
  const { stdout } = await $`find ${extractDir} -name "${CSV_FILENAME}" | head -1`.quiet();
  const csvPath = stdout.toString().trim();
  if (!csvPath) throw new Error(`${CSV_FILENAME} not found in ZIP`);

  console.log(`Extracted to: ${csvPath}`);
  return csvPath;
}

async function seedFromCsv(csvPath: string): Promise<void> {
  const rl = createInterface({
    input: createReadStream(csvPath, { encoding: 'latin1' }),
    crlfDelay: Infinity,
  });

  let headers: string[] = [];
  let batch: SepaRow[] = [];
  let totalProcessed = 0;
  let totalInserted = 0;
  let totalSkipped = 0;

  for await (const line of rl) {
    if (!headers.length) {
      headers = line.split('|').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, ''));
      console.log('Headers:', headers.join(', '));
      continue;
    }

    const row = parseSepaRow(line, headers);
    totalProcessed++;

    if (!row) {
      totalSkipped++;
      continue;
    }

    batch.push(row);

    if (batch.length >= BATCH_SIZE) {
      const result = await prisma.barcodeCache.createMany({
        data: batch.map(r => ({
          barcode: r.barcode,
          name: r.name,
          brand: r.brand,
          quantity: r.quantity,
          source: 'sepa',
        })),
        skipDuplicates: true,
      });
      totalInserted += result.count;
      batch = [];
    }

    if (totalProcessed % LOG_EVERY === 0) {
      console.log(`Processed: ${totalProcessed} | Inserted: ${totalInserted} | Skipped: ${totalSkipped}`);
    }
  }

  // Flush remaining batch
  if (batch.length > 0) {
    const result = await prisma.barcodeCache.createMany({
      data: batch.map(r => ({
        barcode: r.barcode,
        name: r.name,
        brand: r.brand,
        quantity: r.quantity,
        source: 'sepa',
      })),
      skipDuplicates: true,
    });
    totalInserted += result.count;
  }

  console.log('\n── Seed complete ──────────────────────────────');
  console.log(`Total rows processed : ${totalProcessed}`);
  console.log(`Rows inserted        : ${totalInserted}`);
  console.log(`Rows skipped (parse) : ${totalSkipped}`);
  console.log(`Rows already in DB   : ${totalProcessed - totalSkipped - totalInserted}`);
}

async function main() {
  try {
    const csvPath = await downloadAndExtract();
    await seedFromCsv(csvPath);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
