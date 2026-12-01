import { describe, expect, it } from 'vitest';
import { computeTotals, discountCents, formatCents, isValidPercent, normalizeDecimal, subtotalCents } from '../src/lib/money';

describe('subtotais (3)', () => {
  it('preço × quantidade em centavos', () => {
    expect(subtotalCents('12.5', '4')).toBe(5000n);
    expect(subtotalCents('0.1', '3')).toBe(30n); // 0,1×3 sem erro de float
    expect(subtotalCents('19.99', '3')).toBe(5997n);
  });
  it('quantidade fracionada e arredondamento ao centavo', () => {
    expect(subtotalCents('10', '2.5')).toBe(2500n);
    expect(subtotalCents('3.333', '3')).toBe(1000n); // 9,999 → 10,00
    expect(subtotalCents('0.005', '1')).toBe(1n); // meio para cima
    expect(subtotalCents('0.004', '1')).toBe(0n);
  });
});

describe('total bruto e desconto (4, 5, 6)', () => {
  it('exemplo da especificação: 1.000 com 20% → 200 / 800', () => {
    const t = computeTotals([{ price: '100', quantity: '10' }], '20');
    expect(t).toEqual({ gross: 100000n, discount: 20000n, net: 80000n });
  });
  it('soma de vários itens', () => {
    const t = computeTotals(
      [
        { price: '19.99', quantity: '3' },
        { price: '0.1', quantity: '3' },
        { price: '10', quantity: '2.5' },
      ],
      '20',
    );
    expect(t.gross).toBe(5997n + 30n + 2500n);
    expect(t.net).toBe(t.gross - t.discount);
  });
  it('percentuais decimais e extremos', () => {
    expect(discountCents(100000n, '12.5')).toBe(12500n);
    expect(discountCents(100000n, '0')).toBe(0n);
    expect(discountCents(100000n, '100')).toBe(100000n);
    expect(computeTotals([{ price: '50', quantity: '1' }], '0').net).toBe(5000n);
  });
  it('validação do percentual', () => {
    for (const ok of ['0', '20', '12.5', '100', '99.99']) expect(isValidPercent(ok)).toBe(true);
    for (const bad of ['-1', '100.01', '101', 'abc', '', '1.234']) expect(isValidPercent(bad)).toBe(false);
  });
  it('lista vazia', () => {
    expect(computeTotals([], '20')).toEqual({ gross: 0n, discount: 0n, net: 0n });
  });
});

describe('entrada e formatação', () => {
  it('aceita vírgula e ponto, rejeita negativos e lixo', () => {
    expect(normalizeDecimal('12,50', 4)).toBe('12.5');
    expect(normalizeDecimal(' 3 ', 3)).toBe('3');
    expect(normalizeDecimal('0,07', 4)).toBe('0.07');
    for (const bad of ['-1', '', 'abc', '1,2,3', '1e3', '0,00001', '--5']) expect(normalizeDecimal(bad, 4)).toBeNull();
  });
  it('formata em reais (pt-BR)', () => {
    expect(formatCents(123456n)).toBe('R$ 1.234,56');
    expect(formatCents(5n)).toBe('R$ 0,05');
    expect(formatCents(0n)).toBe('R$ 0,00');
    expect(formatCents(100000000n)).toBe('R$ 1.000.000,00');
  });
});
