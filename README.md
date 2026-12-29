# Rullus — Gestão de Equipe

Sistema de cadastro de prestadores para eventos, com filtros por função, classe, disponibilidade habitual, vínculo de trabalho e favoritos. Contém ficha individual, avaliação, histórico de eventos e exportação de backup.

## Arquitetura

- React / TypeScript, Next.js compatível com Vinext
- Cloudflare Worker e D1: persistência de dados por usuário
- Autenticação de Sites: a aplicação recebe a identidade validada pela plataforma e não aceita gravações anônimas.
- As migrações SQL estão em `drizzle/`.

## Privacidade

Este repositório é público e contém somente código-fonte. O arquivo de dados iniciais está propositalmente vazio; dados reais e credenciais não devem ser commitados. O ambiente de nuvem é privado e separado do GitHub.

## Desenvolvimento

Node.js 22+, instalação com npm. Configure um projeto Sites com a binding D1 `DB` e autenticação da plataforma; a publicação requer essa infraestrutura. Não publique a API sem autenticação equivalente.

```sh
npm install
npm run db:generate
npm run build
```
