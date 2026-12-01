import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, buildBackup, buildCsv, parseBackup } from '../src/lib/backup';
import { emptyPurchase, loadPurchase, savePurchase } from '../src/lib/db';
import type { Purchase } from '../src/lib/types';

const sample: Purchase = {
  percent: '12.5',
  products: [
    { id: 'a', name: 'Camiseta; "azul"', price: '19.99', quantity: '3' },
    { id: 'b', name: '=SOMA(A1)', price: '10', quantity: '2.5' },
  ],
};

beforeEach(async () => {
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase('controle-compras');
    r.onsuccess = r.onerror = () => res();
  });
});

describe('persistência IndexedDB (7)', () => {
  it('começa vazio com 20%', async () => {
    expect(await loadPurchase()).toEqual(emptyPurchase());
    expect(emptyPurchase().percent).toBe('20');
  });
  it('dados sobrevivem a "fechar e reabrir" (nova conexão)', async () => {
    await savePurchase(sample);
    expect(await loadPurchase()).toEqual(sample);
  });
  it('sobrescreve com a última gravação', async () => {
    await savePurchase(sample);
    await savePurchase({ percent: '0', products: [] });
    expect(await loadPurchase()).toEqual({ percent: '0', products: [] });
  });
});

describe('backup JSON (9)', () => {
  it('nome do arquivo', () => {
    expect(backupFileName(new Date(2026, 11, 1))).toBe('controle-compras-backup-2026-12-01.json');
  });
  it('exporta e reimporta exatamente', () => {
    const b = buildBackup(sample, new Date('2026-12-01T12:00:00Z'));
    expect(b.version).toBe(1);
    expect(b.exportedAt).toBe('2026-12-01T12:00:00.000Z');
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok && r.purchase).toEqual(sample);
  });
  it('rejeita arquivos inválidos', () => {
    const good = buildBackup(sample);
    const bad: unknown[] = [
      'não é json',
      '[]',
      '{}',
      { ...good, format: 'outro' },
      { ...good, version: 99 },
      { ...good, exportedAt: 'ontem' },
      { ...good, percent: '101' },
      { ...good, percent: '-5' },
      { ...good, products: 'x' },
      { ...good, products: [{ id: '1', name: '', price: '1', quantity: '1' }] },
      { ...good, products: [{ id: '1', name: 'x', price: '-1', quantity: '1' }] },
      { ...good, products: [{ id: '1', name: 'x', price: '1', quantity: 'abc' }] },
      { ...good, products: [null] },
    ];
    for (const b of bad) {
      const r = parseBackup(typeof b === 'string' ? b : JSON.stringify(b));
      expect(r.ok).toBe(false);
    }
  });
  it('importação inválida não altera os dados salvos', async () => {
    await savePurchase(sample);
    const r = parseBackup('{"format":"controle-compras-backup","version":1}');
    expect(r.ok).toBe(false);
    expect(await loadPurchase()).toEqual(sample); // nada foi tocado
  });
});

describe('CSV', () => {
  it('formato brasileiro, escapes e proteção contra fórmulas', () => {
    const csv = buildCsv(sample);
    expect(csv.startsWith('﻿Produto;')).toBe(true);
    expect(csv).toContain('"Camiseta; ""azul""";19,99;3;59,97');
    expect(csv).toContain("'=SOMA(A1);10;2,5;25,00");
    expect(csv).toContain('Total bruto;;;84,97');
    expect(csv).toContain('Desconto (12,5%);;;10,62');
    expect(csv).toContain('Total líquido;;;74,35');
  });
});
