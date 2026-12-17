# Analytics Clubs - Collector

Rotina de coleta local que le a API do EA FC 27 (Modo Clubs) e grava o historico
no Supabase. **Roda apenas na maquina do administrador** e e um projeto separado
do `analytics-clubs-web`: nao vai para a Vercel nem para o mesmo repositorio Git.

Os dois projetos compartilham somente o banco Supabase. Este projeto usa a
**service role** (grava direto, ignorando RLS); o web usa a chave anon sob RLS.

## Requisitos

- Node.js 18.18+ (ou 20+)
- Acesso ao projeto Supabase (URL + service role)

## Configuracao

1. Instale as dependencias:

   ```bash
   npm install
   ```

2. Copie o arquivo de exemplo e preencha:

   ```bash
   cp .env.example .env
   ```

   | Variavel | Descricao |
   |---|---|
   | `SUPABASE_URL` | URL do projeto Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | Chave service role (NUNCA versionar) |
   | `EA_PLATFORM` | Plataforma (fixa `common-gen5` nesta versao) |
   | `ABANDONO_LIMITE_SEGUNDOS` | Limite de abandono (HT012), default 5000 |
   | `EA_INTERVALO_MS` | Intervalo entre chamadas a EA, default 1500 |

   O `.env` esta no `.gitignore` e nunca deve ser versionado.

3. Rode em modo desenvolvimento:

   ```bash
   npm run dev
   ```

## Scripts

| Script | Descricao |
|---|---|
| `npm run dev` | Executa a rotina com tsx (sem build) |
| `npm run build` | Compila TypeScript para `dist/` |
| `npm start` | Roda o build compilado |
| `npm run lint` | Type-check (`tsc --noEmit`) |
| `npm test` | Testes (Vitest) |

## Estrutura

```
analytics-clubs-collector/
  src/
    config.ts       # leitura das variaveis de ambiente
    supabase.ts     # cliente Supabase com service role
    index.ts        # ponto de entrada (esqueleto)
  test/
    fixtures/        # respostas reais da EA (copiadas de docs/ea-samples)
    smoke.test.ts    # teste de fumaca do toolchain
```

## Roadmap (Fase 2 do backlog)

A rotina sera montada nas historias:

1. **HT011** - Identificar o `clubId` das equipes cadastradas pelo nome.
2. **HT005** - Buscar partidas amistosas recentes na EA.
3. **HT006** - Gravar somente partidas ainda nao existentes.
4. **HT012** - Sinalizar partidas com indicio de abandono.
5. **HT010** - Gravar snapshots diarios do clube e do ranking.
6. **HT007** - Orquestrar tudo em um unico comando, com log por execucao.

As fixtures em `test/fixtures/` (respostas reais da EA) serao a base dos testes
de parsing e persistencia, conforme recomendado no relatorio de readiness.

## Execucao (HT007)

A rotina roda por um unico comando, na ordem: identificar clubes (HT011) ->
coletar partidas amistosas (HT005/HT006/HT012) -> gravar snapshots (HT010).

```bash
# desenvolvimento (sem build)
npm run dev

# producao (compilado)
npm run build
npm start
```

Cada execucao gera log com data/hora, clubes processados e erros. Pode ser
executada varias vezes ao dia sem gerar duplicidade (partidas ja gravadas sao
ignoradas; snapshots do dia sao atualizados).

## Agendamento (Windows)

Para rodar automaticamente no Agendador de Tarefas do Windows:

1. Compile uma vez: `npm run build`.
2. Crie uma tarefa basica apontando para o Node:
   - Programa: `node`
   - Argumentos: `dist\index.js`
   - Iniciar em: o caminho desta pasta (`analytics-clubs-collector`)
3. Defina a frequencia (ex.: a cada 2 horas). Como os endpoints da EA so
   retornam as 10 ultimas partidas, a frequencia deve ser suficiente para nao
   perder jogos entre execucoes.

A tarefa retorna codigo de saida 1 quando houve erro, permitindo que o
Agendador registre a falha.
