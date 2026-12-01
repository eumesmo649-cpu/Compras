import { useEffect, useState } from 'react';
import { DEFAULT_PERCENT, formatPercent, isValidPercent, normalizeDecimal, PCT_DECIMALS } from '../lib/money';

interface Props {
  percent: string;
  onChange: (percent: string) => void;
}

export default function DiscountSettings({ percent, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(percent.replace('.', ','));
  const [error, setError] = useState<string | null>(null);

  // Mantém o campo coerente quando o percentual muda por fora (importação, nova compra).
  useEffect(() => {
    setText(percent.replace('.', ','));
    setError(null);
  }, [percent]);

  function handle(value: string) {
    setText(value);
    const n = normalizeDecimal(value, PCT_DECIMALS);
    if (value.trim() === '') return setError('Informe um percentual (0 a 100).');
    if (n === null) return setError(`Valor inválido (até ${PCT_DECIMALS} casas, sem negativos).`);
    if (!isValidPercent(n)) return setError('O percentual não pode passar de 100.');
    setError(null);
    onChange(n); // recalcula imediatamente
  }

  return (
    <section className="rounded-2xl bg-white ring-1 ring-slate-200">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 h-14 text-left"
        aria-expanded={open}
        aria-controls="discount-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="font-semibold text-slate-800">
          Desconto: <span className="text-amber-700">{formatPercent(percent)}</span>
        </span>
        <span className="text-sm text-teal-700 font-semibold">{open ? 'Fechar' : 'Alterar'}</span>
      </button>
      {open && (
        <div id="discount-panel" className="border-t border-slate-100 px-4 pb-4 pt-3">
          <label htmlFor="pct" className="block text-sm font-medium text-slate-700 mb-1">
            Percentual de desconto (%)
          </label>
          <div className="flex gap-2">
            <input
              id="pct"
              className={`field ${error ? 'field-error' : ''}`}
              inputMode="decimal"
              value={text}
              autoComplete="off"
              onChange={(e) => handle(e.target.value)}
              onBlur={() => error && (setText(percent.replace('.', ',')), setError(null))}
            />
            <button
              type="button"
              className="btn btn-secondary shrink-0"
              onClick={() => handle(DEFAULT_PERCENT)}
              aria-label="Restaurar percentual padrão de 20%"
            >
              20%
            </button>
          </div>
          {error ? (
            <p className="mt-1 text-sm text-red-600">{error}</p>
          ) : (
            <p className="mt-1 text-sm text-slate-500">Aceita decimais, de 0 a 100. Ex.: 12,5</p>
          )}
        </div>
      )}
    </section>
  );
}
