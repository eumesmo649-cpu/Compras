import { FormEvent, useRef, useState } from 'react';
import { formatCents, normalizeDecimal, PRICE_DECIMALS, QTY_DECIMALS, subtotalCents } from '../lib/money';

interface Values {
  name: string;
  price: string;
  quantity: string;
}

interface Props {
  initial?: Values;
  submitLabel: string;
  onSubmit: (v: Values) => void;
  onCancel?: () => void;
  autoFocusName?: boolean;
}

/**
 * Campo de preço com vírgula fixa (estilo calculadora):
 * o usuário digita apenas dígitos e a vírgula avança automaticamente.
 * Ex.: digita 1 2 5 0 → exibe "12,50"; digita mais 5 → "125,05" (não, avança: "1.250,5" não, sempre 2 casas)
 * Internamente: mantém apenas dígitos, insere vírgula antes dos últimos 2.
 */
function usePriceMask(initial: string) {
  // Converte valor canônico ("12.5") em dígitos brutos ("1250")
  const toDigits = (canonical: string) => {
    const [i, f = ''] = canonical.split('.');
    return (i + f.padEnd(2, '0').slice(0, 2)).replace(/\D/g, '');
  };

  const [digits, setDigits] = useState(() => initial ? toDigits(initial) : '');

  // Exibe como "0,00", "12,50", "1.250,00" etc.
  const display = (() => {
    const d = digits.replace(/^0+/, '') || '0';
    const padded = d.padStart(3, '0');
    const intPart = padded.slice(0, padded.length - 2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const fracPart = padded.slice(-2);
    return `${intPart},${fracPart}`;
  })();

  // Valor canônico para cálculo ("12.50")
  const canonical = (() => {
    const d = digits.replace(/^0+/, '') || '0';
    const padded = d.padStart(3, '0');
    return `${padded.slice(0, padded.length - 2)}.${padded.slice(-2)}`;
  })();

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      if (digits.length >= 10) return; // limite razoável
      setDigits((d) => (d + e.key).replace(/^0+/, '') || '0');
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      setDigits((d) => d.slice(0, -1));
    }
  }

  function reset() { setDigits(''); }

  return { display, canonical, digits, handleKey, reset };
}

/** Formulário usado tanto para adicionar quanto para editar um produto. */
export default function ProductForm({ initial, submitLabel, onSubmit, onCancel, autoFocusName }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const price = usePriceMask(initial?.price ?? '');
  const [qty, setQty] = useState(initial?.quantity.replace('.', ',') ?? '');
  const [errors, setErrors] = useState<{ name?: string; price?: string; qty?: string }>({});
  const nameRef = useRef<HTMLInputElement>(null);

  const p = normalizeDecimal(price.canonical, PRICE_DECIMALS);
  const q = normalizeDecimal(qty, QTY_DECIMALS);
  const preview = p !== null && q !== null ? formatCents(subtotalCents(p, q)) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Informe o nome do produto.';
    if (!price.digits || price.canonical === '0.00') next.price = 'Informe o preço.';
    if (qty.trim() === '') next.qty = 'Informe a quantidade.';
    else if (q === null) next.qty = `Quantidade inválida (até ${QTY_DECIMALS} casas, sem negativos).`;
    else if (/^0+([.,]0*)?$/.test(qty.trim())) next.qty = 'A quantidade deve ser maior que zero.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit({ name: trimmed, price: p!, quantity: q! });
    if (!initial) {
      setName('');
      price.reset();
      setQty('');
      nameRef.current?.focus();
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div>
        <label htmlFor={`n-${initial ? 'e' : 'a'}`} className="block text-sm font-medium text-slate-700 mb-1">
          Produto
        </label>
        <input
          id={`n-${initial ? 'e' : 'a'}`}
          ref={nameRef}
          className={`field ${errors.name ? 'field-error' : ''}`}
          value={name}
          maxLength={200}
          autoFocus={autoFocusName}
          autoComplete="off"
          placeholder="Ex.: Camiseta básica"
          onChange={(e) => setName(e.target.value)}
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`p-${initial ? 'e' : 'a'}`} className="block text-sm font-medium text-slate-700 mb-1">
            Preço unitário (R$)
          </label>
          <input
            id={`p-${initial ? 'e' : 'a'}`}
            className={`field text-right font-mono ${errors.price ? 'field-error' : ''}`}
            inputMode="numeric"
            value={price.display}
            autoComplete="off"
            readOnly
            onKeyDown={price.handleKey}
          />
          {errors.price && <p className="mt-1 text-sm text-red-600">{errors.price}</p>}
        </div>
        <div>
          <label htmlFor={`q-${initial ? 'e' : 'a'}`} className="block text-sm font-medium text-slate-700 mb-1">
            Quantidade
          </label>
          <input
            id={`q-${initial ? 'e' : 'a'}`}
            className={`field ${errors.qty ? 'field-error' : ''}`}
            inputMode="decimal"
            value={qty}
            autoComplete="off"
            placeholder="1"
            onChange={(e) => setQty(e.target.value)}
          />
          {errors.qty && <p className="mt-1 text-sm text-red-600">{errors.qty}</p>}
        </div>
      </div>
      <p className="text-sm text-slate-500 h-5" aria-live="polite">
        {preview ? (
          <>
            Subtotal: <span className="font-semibold text-slate-800">{preview}</span>
          </>
        ) : (
          ' '
        )}
      </p>
      <div className={onCancel ? 'grid grid-cols-2 gap-3' : ''}>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className={`btn btn-primary ${onCancel ? '' : 'w-full'}`}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
