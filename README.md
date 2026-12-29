# Gestão de Equipes — Rullus

Sistema de cadastro de prestadores de eventos com filtros, prioridade, disponibilidade semanal, ficha individual, avaliações, histórico, favoritos e exportação/importação de backup.

## Acessar o sistema

[**Abrir Gestão de Equipes no GitHub Pages**](https://loganlucky0601.github.io/Gestao_Equipe/)

Frontend React/TypeScript compilado na pasta `docs/`. Banco PostgreSQL e login via Supabase; cada conta acessa apenas seus próprios cadastros. O repositório público não contém registros de profissionais, nem chaves administrativas.

A versão anterior permanece disponível no ambiente privado: [sistema anterior](https://rullus-gestao-prestadores.loganlucky0629.chatgpt.site). Para migrar os dados, exporte o backup JSON pela versão anterior e selecione **Importar** na nova.

## Desenvolver

```sh
cd web
npm ci
npm run dev
npm run build
```

O build atualiza a pasta `docs/`. Configure Pages na branch `main` e pasta `/docs`. Para autenticação com confirmação de e-mail, configure Site URL e Redirect URLs do Supabase com o endereço do GitHub Pages. A migração PostgreSQL está em `supabase/migrations/`. A versão anterior baseada em Worker foi preservada nas demais pastas.

A chave de publicação do Supabase está no código do frontend por design; não é a chave de serviço. O isolamento dos dados é aplicado no banco pelas políticas RLS.
