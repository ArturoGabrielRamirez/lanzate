/**
 * Seed barcode cache from SEPA (Precios Claros) dataset.
 *
 * SEPA is an Argentine government open dataset (~70K+ products from supermarkets).
 * Structure: outer ZIP → per-chain ZIPs → productos.csv (pipe-separated)
 *
 * Usage: bun run scripts/seed-barcode-cache-sepa.ts
 *
 * Safe to run multiple times (skipDuplicates: true).
 */

import { createWriteStream } from 'fs';
import { unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import AdmZip from 'adm-zip';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.PRISMA_DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

// SEPA publishes one ZIP per day of week
const SEPA_BASE = 'https://datos.produccion.gob.ar/dataset/6f47ec76-d1ce-4e34-a7e1-621fe9b1d0b5/resource';
const SEPA_URLS: Record<number, string> = {
  0: `${SEPA_BASE}/f8e75128-515a-436e-bf8d-5c63a62f2005/download/sepa_domingo.zip`,
  1: `${SEPA_BASE}/0a9069a9-06e8-4f98-874d-da5578693290/download/sepa_lunes.zip`,
  2: `${SEPA_BASE}/9dc06241-cc83-44f4-8e25-c9b1636b8bc8/download/sepa_martes.zip`,
  3: `${SEPA_BASE}/1e92cd42-4f94-4071-a165-62c4cb2ce23c/download/sepa_miercoles.zip`,
  4: `${SEPA_BASE}/d076720f-a7f0-4af8-b1d6-1b99d5a90c14/download/sepa_jueves.zip`,
  5: `${SEPA_BASE}/91bc072a-4726-44a1-85ec-4a8467aad27e/download/sepa_viernes.zip`,
  6: `${SEPA_BASE}/b3c3da5d-213d-41e7-8d74-f23fda0a3c30/download/sepa_sabado.zip`,
};

const BATCH_SIZE = 500;
const LOG_EVERY = 5000;

// Column indices in productos.csv (0-based)
// id_comercio|id_bandera|id_sucursal|id_producto|productos_ean|productos_descripcion|
// productos_cantidad_presentacion|productos_unidad_medida_presentacion|productos_marca|...
const COL = {
  id_producto: 3,
  productos_ean: 4,
  descripcion: 5,
  cantidad: 6,
  unidad: 7,
  marca: 8,
};

interface SepaRow {
  barcode: string;
  name: string;
  brand: string | null;
  quantity: string | null;
}

function parseRow(line: string): SepaRow | null {
  const f = line.split('|');
  if (f.length < 9) return null;
  if (f[COL.productos_ean]?.trim() !== '1') return null; // skip non-EAN products

  const barcode = f[COL.id_producto]?.trim() ?? '';
  if (!barcode || !/^\d{8,14}$/.test(barcode)) return null;

  const name = f[COL.descripcion]?.trim() ?? '';
  if (!name) return null;

  const brand = f[COL.marca]?.trim() || null;
  const cantidad = f[COL.cantidad]?.trim() ?? '';
  const unidad = f[COL.unidad]?.trim() ?? '';
  const quantity = cantidad && unidad && unidad !== 'unidad' ? `${cantidad} ${unidad}` : null;

  return { barcode, name, brand, quantity };
}

async function processCsv(
  csvBuffer: Buffer,
  chainName: string,
  seenBarcodes: Set<string>,
  stats: { processed: number; inserted: number; skipped: number }
): Promise<void> {
  const lines = csvBuffer.toString('latin1').split('\n');
  let batch: SepaRow[] = [];

  for (let i = 1; i < lines.length; i++) { // skip header
    const line = lines[i]?.trim();
    if (!line) continue;

    const row = parseRow(line);
    stats.processed++;

    if (!row || seenBarcodes.has(row.barcode)) {
      stats.skipped++;
      continue;
    }

    seenBarcodes.add(row.barcode);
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
      stats.inserted += result.count;
      batch = [];
    }

    if (stats.processed % LOG_EVERY === 0) {
      console.log(`  [${chainName}] processed: ${stats.processed} | inserted: ${stats.inserted}`);
    }
  }

  // Flush remaining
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
    stats.inserted += result.count;
  }
}

async function downloadZip(): Promise<{ path: string; shouldDelete: boolean }> {
  // Allow passing a pre-downloaded ZIP with: bun run script -- --zip-path /path/to/file.zip
  const zipArg = process.argv.findIndex(a => a === '--zip-path');
  if (zipArg !== -1 && process.argv[zipArg + 1]) {
    const path = process.argv[zipArg + 1];
    console.log(`Using pre-downloaded ZIP: ${path}`);
    return { path, shouldDelete: false };
  }

  const url = SEPA_URLS[new Date().getDay()] ?? SEPA_URLS[4];
  const path = join(tmpdir(), 'sepa_outer.zip');

  console.log(`Downloading SEPA from: ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`);

  const buffer = await res.arrayBuffer();
  const { writeFile } = await import('fs/promises');
  await writeFile(path, Buffer.from(buffer));
  console.log(`Downloaded ${(buffer.byteLength / 1024 / 1024).toFixed(1)} MB → ${path}`);
  return { path, shouldDelete: true };
}

async function main() {
  const { path: zipPath, shouldDelete } = await downloadZip();

  const outerZip = new AdmZip(zipPath);
  const innerEntries = outerZip.getEntries().filter(e => e.entryName.endsWith('.zip'));
  console.log(`Found ${innerEntries.length} inner ZIPs (chains)`);

  const seenBarcodes = new Set<string>();
  const stats = { processed: 0, inserted: 0, skipped: 0 };

  let chainErrors = 0;
  for (const innerEntry of innerEntries) {
    const chainName = innerEntry.entryName.split('/').pop() ?? innerEntry.entryName;
    console.log(`\nProcessing: ${chainName}`);

    try {
      const innerBuffer = innerEntry.getData();
      const innerZip = new AdmZip(innerBuffer);
      const csvEntry = innerZip.getEntry('productos.csv');
      if (!csvEntry) {
        console.log(`  ⚠ No productos.csv found, skipping`);
        continue;
      }
      const csvBuffer = csvEntry.getData();
      await processCsv(csvBuffer, chainName, seenBarcodes, stats);
    } catch (err) {
      console.log(`  ⚠ Skipped (parse error): ${(err as Error).message}`);
      chainErrors++;
    }
  }

  if (shouldDelete) await unlink(zipPath).catch(() => {});

  console.log('\n── Seed complete ──────────────────────────────');
  console.log(`Chains processed     : ${innerEntries.length - chainErrors} / ${innerEntries.length} (${chainErrors} skipped)`);

  console.log(`Total rows parsed    : ${stats.processed}`);
  console.log(`Unique barcodes new  : ${stats.inserted}`);
  console.log(`Skipped (dup/parse)  : ${stats.skipped}`);

  await prisma.$disconnect();
  await pool.end();
}

main().catch(async err => {
  console.error(err);
  await prisma.$disconnect().catch(() => {});
  await pool.end().catch(() => {});
  process.exit(1);
});
