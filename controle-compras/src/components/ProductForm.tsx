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
 * Campo de preço com vírgula fixa (estilo calculadora).
 * Usa um <input type="tel"> invisível para abrir o teclado numérico no celular.
 * O display visível mostra o valor formatado; o input oculto recebe os dígitos.
 */
function PriceField({
  id,
  hasError,
  initialCanonical,
  onChange,
}: {
  id: string;
  hasError: boolean;
  initialCanonical: string;
  onChange: (canonical: string) => void;
}) {
  const toDigits = (c: string) => {
    const [i, f = ''] = c.split('.');
    return (i + f.padEnd(2, '0').slice(0, 2)).replace(/\D/g, '');
  };

  const [digits, setDigits] = useState(() => (initialCanonical ? toDigits(initialCanonical) : ''));
  const hiddenRef = useRef<HTMLInputElement>(null);

  const display = (() => {
    const d = digits.replace(/^0+/, '') || '0';
    const padded = d.padStart(3, '0');
    const intPart = padded.slice(0, padded.length - 2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${intPart},${padded.slice(-2)}`;
  })();

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    // Extrai só os dígitos do que foi digitado
    const raw = e.target.value.replace(/\D/g, '');
    if (raw.length > 10) return;
    setDigits(raw);
    const d = raw.replace(/^0+/, '') || '0';
    const padded = d.padStart(3, '0');
    const can = `${padded.slice(0, padded.length - 2)}.${padded.slice(-2)}`;
    onChange(can);
    // Mantém o input oculto sempre vazio para aceitar novos dígitos
    e.target.value = '';
  }

  function focus() {
    hiddenRef.current?.focus();
  }

  return (
    <div className="relative" onClick={focus}>
      {/* Display visual — não recebe foco */}
      <div
        id={id}
        role="textbox"
        aria-label="Preço unitário"
        className={`field text-right font-mono cursor-text flex items-center justify-end ${hasError ? 'field-error' : ''}`}
      >
        {display}
      </div>
      {/* Input invisível que abre o teclado */}
      <input
        ref={hiddenRef}
        type="tel"
        inputMode="numeric"
        className="absolute inset-0 opacity-0 w-full h-full cursor-text"
        value=""
        onChange={handleChange}
        autoComplete="off"
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}

/** Formulário usado tanto para adicionar quanto para editar um produto. */
export default function ProductForm({ initial, submitLabel, onSubmit, onCancel, autoFocusName }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [priceCanonical, setPriceCanonical] = useState(initial?.price ?? '0.00');
  const [qty, setQty] = useState(initial?.quantity.replace('.', ',') ?? '');
  const [errors, setErrors] = useState<{ name?: string; price?: string; qty?: string }>({});
  const nameRef = useRef<HTMLInputElement>(null);

  const p = normalizeDecimal(priceCanonical, PRICE_DECIMALS);
  const q = normalizeDecimal(qty, QTY_DECIMALS);
  const preview = p !== null && q !== null ? formatCents(subtotalCents(p, q)) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Informe o nome do produto.';
    if (!priceCanonical || priceCanonical === '0.00') next.price = 'Informe o preço.';
    if (qty.trim() === '') next.qty = 'Informe a quantidade.';
    else if (q === null) next.qty = `Quantidade inválida (até ${QTY_DECIMALS} casas, sem negativos).`;
    else if (/^0+([.,]0*)?$/.test(qty.trim())) next.qty = 'A quantidade deve ser maior que zero.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit({ name: trimmed, price: p!, quantity: q! });
    if (!initial) {
      setName('');
      setPriceCanonical('0.00');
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
          <PriceField
            id={`p-${initial ? 'e' : 'a'}`}
            hasError={!!errors.price}
            initialCanonical={initial?.price ?? ''}
            onChange={setPriceCanonical}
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
