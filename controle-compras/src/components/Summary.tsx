import { formatCents, formatPercent, type Totals } from '../lib/money';

interface Props {
  totals: Totals;
  percent: string;
  count: number;
}

export default function Summary({ totals, percent, count }: Props) {
  return (
    <section aria-label="Resumo financeiro" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Resumo</h2>
        <span className="text-sm text-slate-500">
          {count} {count === 1 ? 'produto' : 'produtos'}
        </span>
      </div>
      <dl className="mt-3 space-y-2">
        <div className="flex items-baseline justify-between">
          <dt className="text-slate-600">Total bruto</dt>
          <dd className="text-xl font-bold text-slate-900 tabular-nums">{formatCents(totals.gross)}</dd>
        </div>
        <div className="flex items-baseline justify-between rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
          <dt>
            Desconto <span className="ml-1 rounded-md bg-amber-200 px-1.5 py-0.5 text-xs font-bold">{formatPercent(percent)}</span>
          </dt>
          <dd className="text-lg font-bold tabular-nums">− {formatCents(totals.discount)}</dd>
        </div>
        <div className="flex items-baseline justify-between rounded-xl bg-emerald-600 px-3 py-3 text-white">
          <dt className="font-semibold">Total líquido estimado</dt>
          <dd className="text-2xl font-extrabold tabular-nums">{formatCents(totals.net)}</dd>
        </div>
      </dl>
    </section>
  );
}
