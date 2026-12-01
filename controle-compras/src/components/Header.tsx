import { useEffect, useRef, useState } from 'react';

interface Props {
  online: boolean;
  onExportJson: () => void;
  onImportJson: () => void;
  onExportCsv: () => void;
}

export default function Header({ online, onExportJson, onImportJson, onExportCsv }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const item = (label: string, hint: string, fn: () => void) => (
    <button
      type="button"
      role="menuitem"
      className="w-full text-left px-4 py-3 active:bg-slate-100"
      onClick={() => {
        setOpen(false);
        fn();
      }}
    >
      <span className="block font-semibold text-slate-900">{label}</span>
      <span className="block text-sm text-slate-500">{hint}</span>
    </button>
  );

  return (
    <header className="sticky top-0 z-30 bg-teal-700 text-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-lg flex items-center justify-between gap-3 px-4 h-14">
        <div className="min-w-0">
          <h1 className="text-lg font-bold leading-tight truncate">Controle de Compras</h1>
          <p className="flex items-center gap-1.5 text-xs text-teal-100" aria-live="polite">
            <span className={`inline-block h-2 w-2 rounded-full ${online ? 'bg-emerald-300' : 'bg-amber-300'}`} />
            {online ? 'Online' : 'Offline · tudo salvo no aparelho'}
          </p>
        </div>
        <div className="relative" ref={ref}>
          <button
            type="button"
            className="h-11 px-4 rounded-xl bg-white/15 font-semibold active:bg-white/25"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            Backup
          </button>
          {open && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl bg-white text-slate-800 shadow-xl ring-1 ring-slate-200 divide-y divide-slate-100"
            >
              {item('Exportar backup', 'Salva a compra em arquivo .json', onExportJson)}
              {item('Importar backup', 'Substitui a compra atual', onImportJson)}
              {item('Exportar planilha (CSV)', 'Para abrir no Excel ou Planilhas', onExportCsv)}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
