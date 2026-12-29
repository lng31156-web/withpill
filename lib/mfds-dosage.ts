import mfdsRaw from '@/data/mfds-dosage-db.json';
import type { MfdsDosageDatabase, MfdsDosageRecord } from './mfds-types';

const DB = mfdsRaw as MfdsDosageDatabase;

export function getMfdsDosageDb(): MfdsDosageDatabase {
  return DB;
}

export function getMfdsRecordForMedId(medId: string): MfdsDosageRecord | null {
  return DB.records.find((r) => r.medId === medId) || null;
}

export function findMfdsRecordByQuery(
  rawQuery: string,
  fallbackMedId?: string | null
): MfdsDosageRecord | null {
  const clean = rawQuery
    .replace(/\(보정:[^)]+\)/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();

  if (clean.length >= 2) {
    // 1. Exact itemName substring or alias match (longest alias wins so "글루코파지엑스알" beats "글루코파지")
    let best: { rec: MfdsDosageRecord; score: number } | null = null;
    for (const rec of DB.records) {
      const itemCompact = rec.itemName.replace(/\s+/g, '').toLowerCase();
      if (itemCompact.includes(clean)) {
        const score = clean.length + 10;
        if (!best || score > best.score) best = { rec, score };
      }
      for (const alias of rec.aliases) {
        const al = alias.replace(/\s+/g, '').toLowerCase();
        if (clean.includes(al) || al.includes(clean)) {
          const score = Math.min(clean.length, al.length);
          if (score >= 2 && (!best || score > best.score)) {
            best = { rec, score };
          }
        }
      }
    }
    if (best) return best.rec;
  }

  if (fallbackMedId) {
    return getMfdsRecordForMedId(fallbackMedId);
  }
  return null;
}
