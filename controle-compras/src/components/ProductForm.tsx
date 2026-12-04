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
 * Campo de preço estilo banco: vírgula fixa, números deslizam da direita.
 * 0,00 → digita 1 → 0,01 → digita 5 → 0,15 → digita 0 → 1,50 → etc.
 *
 * Estratégia: <input type="tel"> transparente sobreposto ao display visual.
 * O input permanece vazio; capturamos onKeyDown para dígitos e Backspace.
 * Isso abre o teclado numérico normalmente no Android e iOS.
 */
function PriceInput({
  id,
  hasError,
  initialCanonical,
  onCanonicalChange,
}: {
  id: string;
  hasError: boolean;
  initialCanonical: string;
  onCanonicalChange: (v: string) => void;
}) {
  // digits = string de dígitos sem separadores, ex.: "1500" = R$ 15,00
  const initDigits = (c: string) => {
    if (!c || c === '0.00') return '';
    const [i, f = '00'] = c.split('.');
    return (i + f.padEnd(2, '0').slice(0, 2)).replace(/^0+/, '');
  };

  const [digits, setDigits] = useState(() => initDigits(initialCanonical));
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function toCanonical(d: string) {
    if (!d) return '0.00';
    const padded = d.padStart(3, '0');
    return `${padded.slice(0, padded.length - 2)}.${padded.slice(-2)}`;
  }

  function toDisplay(d: string) {
    if (!d) return '0,00';
    const padded = d.padStart(3, '0');
    const intPart = padded.slice(0, padded.length - 2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${intPart},${padded.slice(-2)}`;
  }

  function pushDigit(dig: string) {
    if (digits.length >= 10) return;
    const next = (digits + dig).replace(/^0+/, '') || '';
    setDigits(next);
    onCanonicalChange(toCanonical(next));
  }

  function popDigit() {
    const next = digits.slice(0, -1);
    setDigits(next);
    onCanonicalChange(toCanonical(next));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      pushDigit(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      popDigit();
    } else if (e.key === 'Tab' || e.key === 'Enter') {
      // deixa propagar normalmente
    } else {
      e.preventDefault(); // bloqueia letras, vírgulas etc.
    }
  }

  // No Android o onKeyDown nem sempre dispara — usamos onInput como fallback.
  // O input recebe um caractere; extraímos o dígito e limpamos o campo.
  function handleInput(e: React.FormEvent<HTMLInputElement>) {
    const val = (e.currentTarget.value ?? '').replace(/\D/g, '');
    e.currentTarget.value = '';
    if (!val) return;
    for (const ch of val) pushDigit(ch);
  }

  return (
    <div
      className="relative"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Display visual */}
      <div
        className={[
          'field flex items-center justify-end font-mono text-right select-none cursor-text',
          focused ? 'ring-2 ring-teal-600 border-teal-600' : '',
          hasError ? 'field-error' : '',
        ].join(' ')}
        aria-hidden="true"
      >
        {toDisplay(digits)}
      </div>

      {/* Input real — transparente, cobre o display inteiro */}
      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="numeric"
        value=""
        onChange={() => {/* controlado via onInput */}}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoComplete="off"
        className="absolute inset-0 w-full h-full opacity-0 cursor-text"
        aria-label="Preço unitário"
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
    if (!priceCanonical || priceCanonical === '0.00') next.price = 'Informe o preço (maior que zero).';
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
          <PriceInput
            id={`p-${initial ? 'e' : 'a'}`}
            hasError={!!errors.price}
            initialCanonical={initial?.price ?? '0.00'}
            onCanonicalChange={setPriceCanonical}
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
