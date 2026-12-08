# MarkSuite Ads - monitoramento de anuncios

Painel privado (login) com dados do Meta Ads via Zernio, historico diario em SQLite (Turso),
atualizacao automatica a cada 15 min, alertas por e-mail e relatorio para imprimir em PDF.

## Arquitetura

```
GitHub Actions (15 min) ──► /api/cron/sync ──► Zernio API v1 (leitura) ──► Turso (SQLite)
                                   │                                          ▲
                                   └─► alertas (Resend e-mail + tabela)       │
Navegador ──login──► Next.js (Vercel) ── paginas / e /report ─────────────────┘
```

Decisao: SQLite puro nao funciona na Vercel (disco temporario e somente leitura). Turso e SQLite
na nuvem (libSQL), com o mesmo SQL e plano gratis. Localmente usa o arquivo `local.db`.

## Estrutura

- `app/` paginas (`/` painel, `/report` relatorio, `/login`) e rotas `api/login`, `api/logout`, `api/cron/sync`
- `lib/db.ts` conexao e schema · `lib/zernio.ts` cliente Zernio · `lib/sync.ts` coleta · `lib/alerts.ts` regras
- `lib/session.ts` cookie assinado (HMAC) · `lib/password.ts` scrypt · `middleware.ts` protege tudo
- `scripts/create-user.mjs` cria usuarios · `scripts/check-zernio.mjs` testa a chave

## Modelo do banco

`users`, `login_attempts`, `ads`, `ad_daily (date, ad_id)`, `platform_daily (date, platform)`, `alerts_log`, `sync_runs`.

## Instalacao (passo a passo)

1. `npm install`
2. Turso: crie o banco (`turso db create marksuite-ads`), pegue a URL e o token (`turso db tokens create marksuite-ads`).
3. Zernio: crie uma chave **somente leitura** (`POST /v1/api-keys` com `scope: "profiles"`, `permission: "read"`)
   ou a chave normal em Configuracoes > API. Nunca compartilhe a chave em chat ou no codigo.
4. `cp .env.example .env.local` e preencha. Gere `SESSION_SECRET` e `CRON_SECRET` com `openssl rand -hex 32`.
5. `npm run check:zernio` — **rode antes de tudo**. Os nomes dos parametros de `/ads/insights` foram escritos
   a partir da documentacao, sem teste com chave real; se algo der erro, ajuste so `lib/zernio.ts`.
6. `npm run create-user -- voce@empresa.com "SenhaForte-12+" admin`
7. `npm run dev` e abra http://localhost:3000, depois acione `GET /api/cron/sync` com o header `Authorization: Bearer <CRON_SECRET>`.

## Deploy (Vercel)

1. Suba o projeto no GitHub e importe na Vercel. Cadastre todas as variaveis do `.env.example`.
2. No GitHub: Settings > Secrets > `APP_URL` (https://seu-app.vercel.app) e `CRON_SECRET` (o mesmo valor).
   O workflow `.github/workflows/sync.yml` passa a sincronizar a cada 15 min.
3. `vercel.json` ja agenda 1 sincronizacao diaria como reserva.

## Seguranca

Cookie HttpOnly/SameSite, senha com scrypt, bloqueio apos 5 falhas em 15 min, cabecalhos de seguranca,
endpoint de cron protegido por segredo, chave do Zernio somente no servidor, consultas SQL parametrizadas.
Nao ha cadastro publico: usuarios so sao criados pelo script.

## Alertas

Anuncio reprovado/com problemas, gasto do dia acima de 130% do orcamento e CPC acima de `ALERT_MAX_CPC_USD`.
Cada ocorrencia avisa uma vez. E-mail via Resend (opcional); sem ele, aparece no painel.
WhatsApp fica para uma proxima versao.

## Limites conhecidos

- O historico por plataforma (Facebook/Instagram) comeca quando o sistema e ligado.
- Leads e vendas exigem Pixel/CAPI no site.
- A API v1 do Zernio sera descontinuada em 7/3/2027; migrar para a v2 antes disso.
- Sem testes automatizados nesta versao; o teste de integracao e o `check:zernio`.

## Proximos passos

Testes (Vitest), tela de usuarios, alerta por WhatsApp, varias campanhas, Pixel/CAPI para medir leads.
