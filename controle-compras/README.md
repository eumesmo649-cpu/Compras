# Controle de Compras

Aplicativo web (PWA) mobile-first para acompanhar compras de mercadorias em fornecedores de outras cidades.
Funciona **100% offline**, sem login, com **uma única compra ativa** e backup manual por arquivo.

**Stack:** React · TypeScript · Tailwind CSS · IndexedDB · Service Worker (vite-plugin-pwa) · Vite

## Funcionalidades

- Cadastro, edição e exclusão de produtos (nome, preço unitário, quantidade — inteira ou fracionada).
- Subtotal, total bruto, desconto e total líquido recalculados a cada alteração.
- Percentual de desconto configurável (padrão 20%, aceita decimais, de 0 a 100) em área expansível.
- Dados salvos automaticamente no IndexedDB (sobrevivem a fechar o app e reiniciar o celular).
- Backup: exportar/importar JSON (`controle-compras-backup-AAAA-MM-DD.json`) e exportar CSV.
- "Nova compra" com confirmação (apaga produtos e volta o desconto para 20%).
- Indicador online/offline, instalável no Android.

### Precisão dos cálculos
Nenhum `float` é usado. Preço (até 4 casas), quantidade (até 3) e percentual (até 2) são tratados como inteiros
`BigInt` escalados; cada subtotal e o desconto são arredondados ao centavo (meio para cima). Valores são
guardados como texto decimal e formatados em R$ (pt-BR).

## Estrutura

```
src/
  App.tsx                 tela única, diálogos, backup
  components/             Header, ProductForm, ProductList, Summary, DiscountSettings, ConfirmDialog
  lib/money.ts            aritmética decimal e formatação
  lib/db.ts               IndexedDB
  lib/backup.ts           backup JSON, CSV, validação, download/compartilhamento
  lib/usePurchase.ts      estado + gravação automática
public/icons/             ícones do PWA
tests/                    testes (Vitest)
vite.config.ts            Vite + manifest PWA + Service Worker
```

## Instalação e execução local

Requer Node.js 18+.

```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes
npm run build      # gera dist/ (com Service Worker)
npm run preview    # serve o build em http://localhost:4173 (testar PWA/offline)
```

> O Service Worker só é gerado no build; para testar offline use `npm run build && npm run preview`.

## Publicar no GitHub Pages

O projeto usa `base: './'`, então funciona em qualquer subcaminho (`https://usuario.github.io/repositorio/`).

1. Crie um repositório no GitHub e envie o código (branch `main`).
2. Em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions**.
3. Crie `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on:
  push: { branches: [main] }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: "${{ steps.d.outputs.page_url }}" }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
      - id: d
        uses: actions/deploy-pages@v4
```

Alternativa manual: `npm run build` e publicar o conteúdo de `dist/` na branch `gh-pages`.

## Instalar no celular Android

1. Abra o endereço publicado no Chrome **com internet** (primeiro carregamento).
2. Menu ⋮ → **Instalar aplicativo** / **Adicionar à tela inicial**.
3. Pronto: abre e funciona sem internet.

## Backup

Menu **Backup** no cabeçalho:
- **Exportar backup**: salva/compartilha o `.json` (use "Compartilhar" para enviar ao WhatsApp, Drive etc.).
- **Importar backup**: valida o arquivo e pede confirmação antes de substituir a compra atual. Arquivo inválido não altera nada.
- **Exportar planilha (CSV)**: separador `;`, decimais com vírgula, UTF-8 com BOM (abre direto no Excel/Planilhas).

Como não há histórico, faça um backup antes de iniciar uma nova compra.

## Observações

- Os dados ficam no navegador/aparelho. Limpar os dados do site ou desinstalar o app os apaga — por isso o backup.
- O app pede armazenamento persistente ao navegador para evitar limpezas automáticas.
