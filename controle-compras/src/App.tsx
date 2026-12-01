import { useCallback, useRef, useState } from 'react';
import ConfirmDialog from './components/ConfirmDialog';
import DiscountSettings from './components/DiscountSettings';
import Header from './components/Header';
import ProductForm from './components/ProductForm';
import ProductList from './components/ProductList';
import Summary from './components/Summary';
import { backupFileName, buildBackup, buildCsv, csvFileName, deliverFile, parseBackup } from './lib/backup';
import type { Product, Purchase } from './lib/types';
import { useOnline } from './lib/useOnline';
import { usePurchase } from './lib/usePurchase';

type Dialog =
  | { kind: 'delete'; product: Product }
  | { kind: 'new' }
  | { kind: 'import'; purchase: Purchase; exportedAt: string }
  | null;

export default function App() {
  const online = useOnline();
  const store = usePurchase();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), error ? 7000 : 3000);
  }, []);

  async function exportFile(kind: 'json' | 'csv') {
    try {
      const res =
        kind === 'json'
          ? await deliverFile(backupFileName(), 'application/json', JSON.stringify(buildBackup(store.purchase), null, 2))
          : await deliverFile(csvFileName(), 'text/csv', buildCsv(store.purchase));
      if (res === 'downloaded') notify(kind === 'json' ? 'Backup baixado.' : 'Planilha baixada.');
      if (res === 'shared') notify('Arquivo compartilhado.');
    } catch (e) {
      notify(`Falha ao gerar o arquivo: ${(e as Error).message}`, true);
    }
  }

  async function onFilePicked(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return notify('Arquivo grande demais para ser um backup.', true);
    let text: string;
    try {
      text = await file.text();
    } catch {
      return notify('Não foi possível ler o arquivo selecionado.', true);
    }
    const res = parseBackup(text);
    if (!res.ok) return notify(`Backup inválido: ${res.error} Nada foi alterado.`, true);
    setDialog({ kind: 'import', purchase: res.purchase, exportedAt: res.exportedAt });
  }

  const fmtDate = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

  return (
    <div className="min-h-screen pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Header
        online={online}
        onExportJson={() => void exportFile('json')}
        onImportJson={() => fileRef.current?.click()}
        onExportCsv={() => void exportFile('csv')}
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void onFilePicked(e.target.files?.[0])}
      />

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {store.storageError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {store.storageError}
          </div>
        )}

        <Summary totals={store.totals} percent={store.purchase.percent} count={store.purchase.products.length} />
        <DiscountSettings percent={store.purchase.percent} onChange={store.setPercent} />

        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" aria-label="Adicionar produto">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Novo produto</h2>
          <ProductForm submitLabel="Adicionar produto" onSubmit={store.addProduct} />
        </section>

        <section aria-label="Produtos">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Produtos</h2>
          {store.ready ? (
            <ProductList
              products={store.purchase.products}
              onEdit={store.editProduct}
              onDelete={(product) => setDialog({ kind: 'delete', product })}
            />
          ) : (
            <p className="text-slate-500">Carregando…</p>
          )}
        </section>

        <button type="button" className="btn btn-secondary w-full !text-red-600" onClick={() => setDialog({ kind: 'new' })}>
          Nova compra
        </button>
      </main>

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Excluir produto?"
          message={`“${dialog.product.name}” será removido da compra.`}
          confirmLabel="Excluir"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            store.removeProduct(dialog.product.id);
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'new' && (
        <ConfirmDialog
          title="Iniciar nova compra?"
          message="Todos os produtos atuais serão apagados e o desconto voltará para 20%. Se quiser guardar esta compra, faça um backup antes."
          confirmLabel="Apagar e iniciar"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            store.newPurchase();
            setDialog(null);
            notify('Nova compra iniciada.');
          }}
        />
      )}
      {dialog?.kind === 'import' && (
        <ConfirmDialog
          title="Substituir a compra atual?"
          message={`O backup de ${fmtDate(dialog.exportedAt)} tem ${dialog.purchase.products.length} produto(s) e desconto de ${dialog.purchase.percent.replace('.', ',')}%. A compra atual será substituída.`}
          confirmLabel="Substituir"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            store.replaceAll(dialog.purchase);
            setDialog(null);
            notify('Backup restaurado.');
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-lg rounded-xl px-4 py-3 text-white shadow-lg ${
            toast.error ? 'bg-red-700' : 'bg-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
