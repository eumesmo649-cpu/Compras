import { useState } from 'react';
import { formatCents, formatDecimalBR, formatPrice, subtotalCents } from '../lib/money';
import type { Product } from '../lib/types';
import ProductForm from './ProductForm';

interface Props {
  products: Product[];
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
}

export default function ProductList({ products, onEdit, onDelete }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-slate-500">
        Nenhum produto ainda. Adicione o primeiro acima.
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {products.map((p) =>
        editingId === p.id ? (
          <li key={p.id} className="rounded-2xl bg-white p-4 ring-2 ring-teal-600">
            <ProductForm
              initial={p}
              submitLabel="Salvar"
              autoFocusName
              onCancel={() => setEditingId(null)}
              onSubmit={(v) => {
                onEdit({ ...v, id: p.id });
                setEditingId(null);
              }}
            />
          </li>
        ) : (
          <li key={p.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 break-words">{p.name}</p>
                <p className="mt-0.5 text-sm text-slate-500">
                  {formatPrice(p.price)} × {formatDecimalBR(p.quantity)}
                </p>
              </div>
              <p className="shrink-0 text-lg font-bold text-slate-900 tabular-nums">
                {formatCents(subtotalCents(p.price, p.quantity))}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn btn-secondary !h-11"
                onClick={() => setEditingId(p.id)}
                aria-label={`Editar ${p.name}`}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn-secondary !h-11 !text-red-600"
                onClick={() => onDelete(p)}
                aria-label={`Excluir ${p.name}`}
              >
                Excluir
              </button>
            </div>
          </li>
        ),
      )}
    </ul>
  );
}
