/**
 * Aritmética decimal exata com BigInt — nenhum número de ponto flutuante é usado nos cálculos.
 *
 * Representações internas:
 *  - preço:       inteiro em 1/10.000 de real (até 4 casas decimais)
 *  - quantidade:  inteiro em 1/1.000 (até 3 casas decimais)
 *  - percentual:  inteiro em 1/100 de ponto percentual (até 2 casas decimais)
 *  - valores finais (subtotal, bruto, desconto, líquido): CENTAVOS (bigint)
 *
 * Os campos são guardados/exportados como strings decimais ("12.5") para não perder precisão.
 */

export const PRICE_DECIMALS = 4;
export const QTY_DECIMALS = 3;
export const PCT_DECIMALS = 2;
export const DEFAULT_PERCENT = '20';

const DECIMAL_RE = /^\d+(?:[.,]\d+)?$/;

/** Converte texto digitado (aceita vírgula ou ponto) para inteiro escalado. null se inválido. */
export function parseScaled(input: unknown, decimals: number): bigint | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return null;
    input = String(input);
  }
  if (typeof input !== 'string') return null;
  const text = input.trim();
  if (!DECIMAL_RE.test(text)) return null;
  const [intPart, fracRaw = ''] = text.replace(',', '.').split('.');
  if (fracRaw.length > decimals) {
    // Aceita zeros à direita além do limite (ex.: "1.50000"), rejeita dígitos significativos perdidos.
    if (/[1-9]/.test(fracRaw.slice(decimals))) return null;
  }
  const frac = fracRaw.slice(0, decimals).padEnd(decimals, '0');
  return BigInt(intPart + frac);
}

/** Texto decimal canônico ("12.5", "3", "0.07") a partir de um inteiro escalado. */
export function scaledToString(value: bigint, decimals: number): string {
  const s = value.toString().padStart(decimals + 1, '0');
  const intPart = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).replace(/0+$/, '');
  return frac ? `${intPart}.${frac}` : intPart;
}

/** Normaliza um texto decimal para a forma canônica, ou null se inválido. */
export function normalizeDecimal(input: unknown, decimals: number): string | null {
  const v = parseScaled(input, decimals);
  return v === null ? null : scaledToString(v, decimals);
}

/** Divisão inteira com arredondamento "meio para cima" (valores não negativos). */
function divRound(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** Subtotal em centavos = preço × quantidade, arredondado ao centavo. */
export function subtotalCents(price: string, quantity: string): bigint {
  const p = parseScaled(price, PRICE_DECIMALS);
  const q = parseScaled(quantity, QTY_DECIMALS);
  if (p === null || q === null) return 0n;
  // p em 1e-4, q em 1e-3 → produto em 1e-7 → centavos = 1e-2 → dividir por 1e5
  return divRound(p * q, 10n ** BigInt(PRICE_DECIMALS + QTY_DECIMALS - 2));
}

/** Desconto em centavos = bruto × (percentual / 100), arredondado ao centavo. */
export function discountCents(grossCents: bigint, percent: string): bigint {
  const pct = parseScaled(percent, PCT_DECIMALS);
  if (pct === null) return 0n;
  // pct em 1e-2 de ponto percentual → fração = pct / (100 * 100)
  return divRound(grossCents * pct, 10n ** BigInt(PCT_DECIMALS + 2));
}

/** Percentual válido: 0 ≤ p ≤ 100. */
export function isValidPercent(percent: string): boolean {
  const v = parseScaled(percent, PCT_DECIMALS);
  return v !== null && v <= 100n * 10n ** BigInt(PCT_DECIMALS);
}

export interface Totals {
  gross: bigint;
  discount: bigint;
  net: bigint;
}

export interface LineItem {
  price: string;
  quantity: string;
}

export function computeTotals(items: LineItem[], percent: string): Totals {
  const gross = items.reduce((acc, it) => acc + subtotalCents(it.price, it.quantity), 0n);
  const pct = isValidPercent(percent) ? percent : '0';
  const discount = discountCents(gross, pct);
  return { gross, discount, net: gross - discount };
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos como "R$ 1.234,56" sem passar por float na parte inteira. */
export function formatCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const reais = abs / 100n;
  const cs = (abs % 100n).toString().padStart(2, '0');
  const intFmt = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${intFmt},${cs}`;
}

/** Formata um texto decimal canônico no padrão brasileiro (vírgula), mantendo todas as casas. */
export function formatDecimalBR(value: string, minFraction = 0): string {
  const [i, f = ''] = value.split('.');
  const intFmt = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const frac = f.padEnd(minFraction, '0');
  return frac ? `${intFmt},${frac}` : intFmt;
}

/** Preço unitário: ao menos 2 casas, mais se existirem. */
export function formatPrice(price: string): string {
  return `R$ ${formatDecimalBR(price, 2)}`;
}

export function formatPercent(percent: string): string {
  return `${formatDecimalBR(percent)}%`;
}

/** Centavos → "1234,56" (para CSV, sem símbolo nem separador de milhar). */
export function centsToPlain(cents: bigint): string {
  const abs = cents < 0n ? -cents : cents;
  return `${cents < 0n ? '-' : ''}${abs / 100n},${(abs % 100n).toString().padStart(2, '0')}`;
}

// Mantido para referência/testes de formatação nativa.
export { brl as _intlBRL };
