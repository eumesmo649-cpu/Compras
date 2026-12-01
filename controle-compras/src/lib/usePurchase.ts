import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emptyPurchase, loadPurchase, requestPersistence, savePurchase } from './db';
import { newId } from './backup';
import { computeTotals, DEFAULT_PERCENT } from './money';
import type { Product, Purchase } from './types';

export type SaveStatus = 'idle' | 'error';

/**
 * Estado da compra ativa com gravação automática no IndexedDB.
 * As gravações são serializadas (uma por vez) e sempre gravam o estado mais recente.
 */
export function usePurchase() {
  const [purchase, setPurchase] = useState<Purchase>(emptyPurchase);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const latest = useRef<Purchase>(purchase);
  const writing = useRef(false);
  const dirty = useRef(false);
  const loaded = useRef(false);

  useEffect(() => {
    let alive = true;
    loadPurchase()
      .then((p) => {
        if (!alive) return;
        latest.current = p;
        setPurchase(p);
      })
      .catch((e: unknown) => {
        if (alive) setStorageError(`Não foi possível ler os dados salvos: ${(e as Error).message}`);
      })
      .finally(() => {
        loaded.current = true;
        if (alive) setReady(true);
      });
    void requestPersistence();
    return () => {
      alive = false;
    };
  }, []);

  const flush = useCallback(async () => {
    if (writing.current) {
      dirty.current = true;
      return;
    }
    writing.current = true;
    try {
      do {
        dirty.current = false;
        await savePurchase(latest.current);
      } while (dirty.current);
      setStorageError(null);
    } catch (e) {
      setStorageError(
        `Não foi possível salvar neste aparelho: ${(e as Error).message} Faça um backup para não perder a compra.`,
      );
    } finally {
      writing.current = false;
    }
  }, []);

  const update = useCallback(
    (fn: (p: Purchase) => Purchase) => {
      const next = fn(latest.current);
      latest.current = next;
      setPurchase(next);
      if (loaded.current) void flush();
    },
    [flush],
  );

  const addProduct = useCallback(
    (p: Omit<Product, 'id'>) => update((cur) => ({ ...cur, products: [...cur.products, { ...p, id: newId() }] })),
    [update],
  );
  const editProduct = useCallback(
    (p: Product) => update((cur) => ({ ...cur, products: cur.products.map((x) => (x.id === p.id ? p : x)) })),
    [update],
  );
  const removeProduct = useCallback(
    (id: string) => update((cur) => ({ ...cur, products: cur.products.filter((x) => x.id !== id) })),
    [update],
  );
  const setPercent = useCallback((percent: string) => update((cur) => ({ ...cur, percent })), [update]);
  const replaceAll = useCallback((p: Purchase) => update(() => p), [update]);
  const newPurchase = useCallback(() => update(() => ({ products: [], percent: DEFAULT_PERCENT })), [update]);

  const totals = useMemo(() => computeTotals(purchase.products, purchase.percent), [purchase]);

  return {
    purchase,
    totals,
    ready,
    storageError,
    addProduct,
    editProduct,
    removeProduct,
    setPercent,
    replaceAll,
    newPurchase,
  };
}
