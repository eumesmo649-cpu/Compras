import { centsToPlain, isValidPercent, normalizeDecimal, PCT_DECIMALS, PRICE_DECIMALS, QTY_DECIMALS, subtotalCents } from './money';
import type { Product, Purchase } from './types';
import { computeTotals } from './money';

export const BACKUP_FORMAT = 'controle-compras-backup';
export const BACKUP_VERSION = 1;
const MAX_PRODUCTS = 5000;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  percent: string;
  products: Product[];
}

export function buildBackup(purchase: Purchase, now = new Date()): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    percent: purchase.percent,
    products: purchase.products.map((p) => ({ id: p.id, name: p.name, price: p.price, quantity: p.quantity })),
  };
}

export function backupFileName(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `controle-compras-backup-${y}-${m}-${d}.json`;
}

export type ParseResult = { ok: true; purchase: Purchase; exportedAt: string } | { ok: false; error: string };

/** Valida estrutura e dados. Nunca lança; qualquer problema vira { ok: false }. */
export function parseBackup(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'Estrutura do arquivo inválida.' };
  }
  const o = data as Record<string, unknown>;
  if (o.format !== BACKUP_FORMAT) return { ok: false, error: 'Este arquivo não é um backup do Controle de Compras.' };
  if (typeof o.version !== 'number' || !Number.isInteger(o.version) || o.version < 1) {
    return { ok: false, error: 'Versão do backup ausente ou inválida.' };
  }
  if (o.version > BACKUP_VERSION) {
    return { ok: false, error: 'Backup de uma versão mais nova do aplicativo. Atualize o app e tente novamente.' };
  }
  if (typeof o.exportedAt !== 'string' || Number.isNaN(Date.parse(o.exportedAt))) {
    return { ok: false, error: 'Data de exportação ausente ou inválida.' };
  }
  const percent = normalizeDecimal(o.percent, PCT_DECIMALS);
  if (percent === null || !isValidPercent(percent)) {
    return { ok: false, error: 'Percentual de desconto inválido (use 0 a 100).' };
  }
  if (!Array.isArray(o.products)) return { ok: false, error: 'Lista de produtos ausente.' };
  if (o.products.length > MAX_PRODUCTS) return { ok: false, error: 'Produtos demais no arquivo.' };

  const products: Product[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < o.products.length; i++) {
    const raw = o.products[i];
    const n = i + 1;
    if (!raw || typeof raw !== 'object') return { ok: false, error: `Produto ${n}: formato inválido.` };
    const r = raw as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name) return { ok: false, error: `Produto ${n}: nome ausente.` };
    if (name.length > 200) return { ok: false, error: `Produto ${n}: nome muito longo.` };
    const price = normalizeDecimal(r.price, PRICE_DECIMALS);
    if (price === null) return { ok: false, error: `Produto ${n}: preço inválido.` };
    const quantity = normalizeDecimal(r.quantity, QTY_DECIMALS);
    if (quantity === null) return { ok: false, error: `Produto ${n}: quantidade inválida.` };
    let id = typeof r.id === 'string' && r.id && !ids.has(r.id) ? r.id : newId();
    while (ids.has(id)) id = newId();
    ids.add(id);
    products.push({ id, name, price, quantity });
  }
  return { ok: true, purchase: { products, percent }, exportedAt: o.exportedAt };
}

let counter = 0;
export function newId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  counter += 1;
  return `${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 8)}`;
}

function csvCell(value: string): string {
  // Neutraliza injeção de fórmula em planilhas (=, +, -, @) e escapa aspas.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * CSV para planilhas brasileiras: separador ";", decimais com vírgula, BOM UTF-8 (acentos corretos no Excel).
 */
export function buildCsv(purchase: Purchase): string {
  const lines: string[] = [['Produto', 'Preço unitário (R$)', 'Quantidade', 'Subtotal (R$)'].join(';')];
  for (const p of purchase.products) {
    lines.push(
      [
        csvCell(p.name),
        p.price.replace('.', ','),
        p.quantity.replace('.', ','),
        centsToPlain(subtotalCents(p.price, p.quantity)),
      ].join(';'),
    );
  }
  const t = computeTotals(purchase.products, purchase.percent);
  lines.push('');
  lines.push(['Total bruto', '', '', centsToPlain(t.gross)].join(';'));
  lines.push([`Desconto (${purchase.percent.replace('.', ',')}%)`, '', '', centsToPlain(t.discount)].join(';'));
  lines.push(['Total líquido', '', '', centsToPlain(t.net)].join(';'));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function csvFileName(now = new Date()): string {
  return backupFileName(now).replace('backup-', '').replace('.json', '.csv');
}

/** Baixa ou compartilha um arquivo. Usa a folha de compartilhamento do celular quando disponível. */
export async function deliverFile(name: string, mime: string, content: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const file = new File([blob], name, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
      // qualquer outra falha → cai no download normal
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
