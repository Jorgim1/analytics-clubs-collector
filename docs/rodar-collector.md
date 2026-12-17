# Como rodar o collector na sua máquina (Windows / PowerShell)

O collector lê a API do EA FC 27 e grava o histórico no Supabase.
Roda **só na sua máquina** (não vai pra Vercel).

> Rode os comandos dentro da pasta:
> `c:\Users\jorgi\workspace\stats-clubs\analytics-clubs-collector`

---

## 1. Primeira vez

Instale as dependências:

```powershell
npm install
```

Crie o arquivo de ambiente (se ainda não existe) e preencha:

```powershell
Copy-Item .env.example .env
```

Preencha no `.env`:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `SUPABASE_URL` | Sim | URL do projeto Supabase (o mesmo do web) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Chave service role |
| `EA_PLATFORM` | Não | Padrão `common-gen5` |
| `ABANDONO_LIMITE_SEGUNDOS` | Não | Padrão `5000` |
| `EA_INTERVALO_MS` | Não | Padrão `1500` |

---

## 2. Rodar a coleta

```powershell
npm run dev
```

É isso. O comando faz uma execução completa (identifica clubes, coleta partidas
e grava snapshots) e mostra o log no terminal. Pode rodar várias vezes ao dia —
partidas já gravadas são ignoradas.

---

## 3. Versão compilada (opcional)

Se preferir rodar o build (mais rápido, usado no agendamento):

```powershell
npm run build
npm start
```

---

## Resumo rápido

```powershell
# a partir da pasta analytics-clubs-collector
npm install     # 1ª vez
npm run dev     # rodar a coleta
```
