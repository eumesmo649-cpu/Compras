import { DEFAULT_PERCENT } from './money';
import type { Product, Purchase } from './types';

const DB_NAME = 'controle-compras';
const DB_VERSION = 1;
const STORE = 'state';
const KEY = 'purchase';

export const emptyPurchase = (): Purchase => ({ products: [], percent: DEFAULT_PERCENT });

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao abrir o armazenamento local.'));
    req.onblocked = () => reject(new Error('Armazenamento bloqueado por outra aba aberta.'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        let result: T;
        req.onsuccess = () => {
          result = req.result;
        };
        // Só resolve quando a transação é efetivamente confirmada (durável).
        t.oncomplete = () => {
          db.close();
          resolve(result);
        };
        t.onerror = () => {
          db.close();
          reject(t.error ?? req.error ?? new Error('Erro de armazenamento.'));
        };
        t.onabort = () => {
          db.close();
          reject(t.error ?? new Error('Gravação cancelada (armazenamento cheio?).'));
        };
      }),
  );
}

function isProduct(p: unknown): p is Product {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    typeof o.price === 'string' &&
    typeof o.quantity === 'string'
  );
}

/** Carrega a compra ativa. Dados ausentes ou corrompidos → compra vazia (sem lançar). */
export async function loadPurchase(): Promise<Purchase> {
  const raw = await tx<unknown>('readonly', (s) => s.get(KEY));
  if (!raw || typeof raw !== 'object') return emptyPurchase();
  const o = raw as Record<string, unknown>;
  const products = Array.isArray(o.products) ? o.products.filter(isProduct) : [];
  const percent = typeof o.percent === 'string' ? o.percent : DEFAULT_PERCENT;
  return { products, percent };
}

export async function savePurchase(purchase: Purchase): Promise<void> {
  // Clona para valor simples (structured clone não aceita proxies/objetos exóticos).
  const plain: Purchase = {
    percent: purchase.percent,
    products: purchase.products.map((p) => ({ id: p.id, name: p.name, price: p.price, quantity: p.quantity })),
  };
  await tx('readwrite', (s) => s.put(plain, KEY));
}

/** Solicita armazenamento persistente (evita limpeza automática pelo navegador). Melhor esforço. */
export async function requestPersistence(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignora */
  }
}
