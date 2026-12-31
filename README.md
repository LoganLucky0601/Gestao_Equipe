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

## Ativar login com Google

O botão já chama Supabase Auth, mas precisa de configuração administrativa do provedor Google antes de funcionar.

1. No [Google Auth Platform](https://console.cloud.google.com/auth/clients), crie ou selecione um projeto. Configure a marca e a audiência (se estiver em modo de teste, adicione sua conta Google como testador). Crie um cliente OAuth do tipo **Web application**.
2. Em Authorized JavaScript origins, adicione `https://loganlucky0601.github.io`. Em Authorized redirect URIs, adicione `https://vexzlynpluwgllhukekk.supabase.co/auth/v1/callback`.
3. No [Supabase — Authentication](https://supabase.com/dashboard/project/vexzlynpluwgllhukekk/auth/providers), habilite Google, insira o Client ID e o Client Secret do Google e salve. Não coloque o Client Secret neste repositório.
4. Em URL Configuration do Supabase, configure Site URL e adicione à lista de Redirect URLs: `https://loganlucky0601.github.io/Gestao_Equipe/`.
5. Volte à aplicação e selecione Continuar com Google. O login por e-mail continua disponível.

## Gestão de escalas (v2)

A aba Gestão de escalas permite criar eventos, selecionar profissionais habilitados, registrar confirmação, chegada, saída individual, carga combinada, cachê e valor por hora extra. A finalização geral e o término previsto são opcionais. Se não houver saída nem finalização real, o cálculo usa o término previsto e é identificado como previsão. A carga base inicial é 8h30 para garçom, 10h para maître e 12h para copeiro; funções duplas assumem a referência de maître ou copeiro e podem ser ajustadas individualmente. As extras são calculadas proporcionalmente aos minutos excedentes. Os valores são opcionais e a exportação de pagamentos é opt-in. As escalas têm salvamento automático em `public.event_scales`, políticas RLS por conta e controle de revisão; nenhum cadastro profissional é modificado. O CSV é compatível com Excel e o botão de impressão permite salvar PDF. O histórico individual anterior permanece independente.
