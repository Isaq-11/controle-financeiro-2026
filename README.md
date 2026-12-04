# Controle Financeiro Pessoal & Compartilhado

[![Spring Boot](<https://img.shields.io/badge/Spring%20Boot-4.0.6-brightgreen.svg>)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff.svg)](https://vite.dev/)
[![OpenAPI](<https://img.shields.io/badge/Swagger-OpenAPI%203-green.svg>)](#11-documentação-da-api-swagger--openapi)
[![PWA](<https://img.shields.io/badge/PWA-instalável%20e%20offline-purple.svg>)](#9-pwa)
[![IA](<https://img.shields.io/badge/IA-Google%20Gemini-orange.svg>)](#10-integração-com-ia-google-gemini)

Aplicação web para controlar receitas e despesas pessoais e **compartilhar carteiras** com outras pessoas.
Quando alguém lança uma transação numa carteira compartilhada, os demais membros são avisados na hora,
em qualquer tela do sistema. O sistema também gera relatórios, exporta CSV/PDF e pede a uma IA um diagnóstico da saúde financeira da carteira.

## Links da versão publicada

| O quê                                   | Endereço                                                                       |
| :--------------------------------------- | :------------------------------------------------------------------------------ |
| **Aplicação (frontend, Vercel)** | https://controle-financeiro-2026-frontend.vercel.app                            |
| **API (backend, Render)**          | `https://controle-financeiro-2026-backend.onrender.com`                       |
| **Swagger UI**                     | `https://controle-financeiro-2026-backend.onrender.com/swagger-ui/index.html` |
| **Banco de dados**                 | TiDB Cloud (MySQL compatível), região `sa-east-1`                           |

> **Atenção (plano gratuito do Render):** o serviço "dorme" depois de alguns minutos sem uso. A primeira
> requisição depois disso pode levar cerca de um minuto para responder. Abra o link da API ou o Swagger
> antes de apresentar o sistema.

**Usuário de demonstração** (criado automaticamente pelo `DataInitializer` quando o banco está vazio):

| E-mail                | Senha           |
| :-------------------- | :-------------- |
| `usuario@teste.com` | `123456User!` |

> O lançamento inicial de R$ 2.500,00 existe **somente nesse usuário de demonstração**. Contas criadas pelo cadastro nascem com a carteira vazia (saldo R$ 0,00).

---

## Sumário

1. [Arquitetura](#1-arquitetura)
2. [Requisitos da atividade e onde estão atendidos](#2-requisitos-da-atividade-e-onde-estão-atendidos)
3. [Pré-requisitos](#3-pré-requisitos)
4. [Variáveis de ambiente](#4-variáveis-de-ambiente)
5. [Banco de dados](#5-banco-de-dados)
6. [Como rodar localmente](#6-como-rodar-localmente)
7. [Deploy (TiDB + Render + Vercel)](#7-deploy-tidb--render--vercel)
8. [Tempo real (SSE) e notificações](#8-tempo-real-sse-e-notificações)
9. [PWA](#9-pwa)
10. [Integração com IA (Google Gemini)](#10-integração-com-ia-google-gemini)
11. [Documentação da API (Swagger / OpenAPI)](#11-documentação-da-api-swagger--openapi)
12. [Segurança (OWASP Top 10)](#12-segurança-owasp-top-10)
13. [Testes](#13-testes)
14. [Decisões de projeto](#14-decisões-de-projeto)
15. [Solução de problemas](#15-solução-de-problemas)

---

## 1. Arquitetura

```
 Navegador (PWA instalável)                         Internet
 ┌───────────────────────────┐
 │ React 19 + Vite           │   HTTPS (fetch / axios, Authorization: Bearer <JWT>)
 │ Service Worker + Manifest │ ───────────────────────────────┐
 └─────────────▲─────────────┘                                │
               │ arquivos estáticos                           ▼
 ┌─────────────┴─────────────┐          ┌───────────────────────────────────────┐
 │ Vercel (frontend)         │          │ Render (backend – Docker)             │
 │ SPA + cabeçalhos/CSP      │          │ Spring Boot 4 · Java 17               │
 └───────────────────────────┘          │  Controller → Service → Repository    │
                                        │  TokenService (JWT HS256)             │
                                        │  SseNotificacaoService (tempo real)   │
                                        │  AiService ───────────► Google Gemini │
                                        │  RateLimitingFilter · SecurityHeaders │
                                        └──────────────────┬────────────────────┘
                                                           │ JDBC + TLS (VERIFY_IDENTITY)
                                                           ▼
                                        ┌───────────────────────────────────────┐
                                        │ TiDB Cloud (MySQL compatível)         │
                                        └───────────────────────────────────────┘
```

**Stack**

| Camada     | Tecnologias                                                                                                                                             |
| :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend   | React 19, React Router 7, Vite 8, Axios, Recharts, Lucide, **CSS próprio** (design system em `frontend/src/styles/app.css`, tema claro/escuro) |
| Backend    | Spring Boot 4.0.6, Java 17, Spring Data JPA/Hibernate, Bean Validation, Spring Mail, SpringDoc OpenAPI                                                  |
| Banco      | TiDB Cloud em produção; MySQL 8 em desenvolvimento local; H2 em memória nos testes                                                                   |
| Tempo real | Server-Sent Events (SSE)                                                                                                                                |
| IA         | Google Gemini (plano gratuito)                                                                                                                          |
| Deploy     | Vercel (front), Render (back, via `backend/Dockerfile`), TiDB Cloud (banco)                                                                           |

**Estrutura do repositório**

```
backend/                      API Spring Boot
  src/main/java/com/ifpr/backend/
    config/                   CORS, filtros de segurança, OpenAPI, rate limit
    controller/               endpoints REST (e /api/v1/stream do SSE)
    service/                  regras de negócio, TokenService (JWT), SessaoService, SSE, IA
    repository/ model/ dto/ exception/
  src/test/                   testes JUnit 5 + Mockito
frontend/                     SPA React
  public/                     manifest, sw.js (service worker), ícones, offline.html
  src/
    components/ui/            botões, campos, modal, toasts… (reutilizáveis)
    components/layout/        AppLayout (SSE global), menu da conta, moldura de login
    pages/                    Login, Painel, Carteiras, Categorias, Relatórios…
    services/                 AuthContext, sessionStore (sessão por aba), SseService
    styles/app.css            todo o CSS do sistema
docker-compose.yml            ambiente local completo (MySQL + back + front)
```

---

## 2. Requisitos da atividade e onde estão atendidos

| Item                      | O que foi feito                                                                                                              | Onde                                                                                   |
| :------------------------ | :--------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| 1.1 Integração completa | Front e back integrados, sem dados mockados; autenticação, carteiras, transações e compartilhamento persistidos no banco | `frontend/src/services/*`, `backend/.../controller`                                |
| 1.2 Tempo real            | **SSE** global: avisa os outros membros de qualquer alteração em carteira compartilhada, em qualquer tela            | [Seção 8](#8-tempo-real-sse-e-notificações)                                         |
| 1.3 Relatórios           | Resumo do período, gráficos por categoria e por mês, extrato, exportação **CSV** e **PDF** (impressão)     | `frontend/src/pages/Relatorios`                                                      |
| 1.4 IA                    | Diagnóstico financeiro com nota de 0–100, pontos fortes/riscos e recomendações                                           | [Seção 10](#10-integração-com-ia-google-gemini)                                     |
| 1.5 PWA                   | Instalável, funciona offline (casca do app), avisa nova versão                                                             | [Seção 9](#9-pwa)                                                                     |
| 1.6 Segurança            | JWT assinado, controle de acesso por carteira, rate limit, cabeçalhos HTTP + CSP, segredos fora do Git                      | [Seção 12](#12-segurança-owasp-top-10)                                               |
| 1.7 Arquitetura e testes  | Camadas Controller → Service → Repository, DTOs, tratamento global de erros, testes unitários                             | [Seção 13](#13-testes)                                                                |
| 1.8 Deploy                | Vercel + Render + TiDB, link no topo deste README                                                                            | [Seção 7](#7-deploy-tidb--render--vercel)                                             |
| 1.9 Documentação        | Este README, variáveis de ambiente e Swagger                                                                                | [Seção 4](#4-variáveis-de-ambiente), [11](#11-documentação-da-api-swagger--openapi) |

---

## 3. Pré-requisitos

- **Java 17** ou superior (o projeto compila com `java.version = 17`)
- **Node.js 20** ou superior e npm
- **Maven**: não precisa instalar, o projeto traz o Maven Wrapper (`mvnw` / `mvnw.cmd`)
- Um banco **MySQL-compatível**: a conta gratuita do TiDB Cloud (padrão do projeto) **ou** um MySQL 8 local
- (Opcional) **Docker**, para subir tudo com `docker compose`
- (Opcional) Chave gratuita do Google AI Studio para a IA

---

## 4. Variáveis de ambiente

### Backend

Localmente, coloque-as em `backend/src/main/resources/application-secrets.properties` (arquivo **ignorado pelo Git**;
use `application-secrets.properties.example` como modelo). No Render, cadastre-as em *Environment*.

| Variável                  | Obrigatória | Descrição                                                                                                                                     |
| :------------------------- | :----------: | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_USERNAME`            |     sim     | Usuário do banco. No TiDB Cloud precisa do **prefixo do cluster**: `PREFIXO.root`                                                      |
| `DB_PASSWORD`            |     sim     | Senha do banco                                                                                                                                  |
| `JWT_SECRET`             |     sim     | Segredo para assinar os tokens, **mínimo 32 caracteres**. Sem ele o servidor **não inicia**. Gere com `openssl rand -base64 48` |
| `DB_URL`                 |     não     | URL JDBC. Padrão: o cluster TiDB do projeto. Para MySQL local: `jdbc:mysql://localhost:3306/financeiro`                                      |
| `CORS_ALLOWED_ORIGINS`   |     não     | Origens do front permitidas, separadas por vírgula. Padrão: localhost + o domínio da Vercel. **Ajuste se o domínio mudar**            |
| `JWT_EXPIRATION_SECONDS` |     não     | Validade do token. Padrão: `28800` (8 horas)                                                                                                 |
| `MAIL_USERNAME`          |    não*    | Conta Gmail que envia o e-mail de recuperação de senha                                                                                        |
| `SPRING_MAIL_PASSWORD`   |    não*    | **Senha de app** do Gmail (não é a senha da conta). No arquivo local: `spring.mail.password`                                          |
| `GEMINI_API_KEY`         |    não**    | Chave do Google AI Studio                                                                                                                       |
| `GEMINI_MODEL`           |     não     | Modelo do Gemini. Padrão: `gemini-flash-lite-latest`                                                                                         |
| `PORT`                   |     não     | Porta HTTP. Padrão `8081` (o Render define sozinho)                                                                                          |

\* Sem e-mail configurado, tudo funciona, exceto o envio do código de "esqueci minha senha".
\*\* Sem a chave, o sistema funciona e o card de IA avisa que a análise não está ativada.

### Frontend

| Variável             | Onde                                                             | Descrição                                                                                                                                                 |
| :-------------------- | :--------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `frontend/.env` (local) · *Environment Variables* da Vercel | URL base da API, **sem barra no final**. Padrão: `http://localhost:8081`. Em produção: `https://controle-financeiro-2026-backend.onrender.com` |

> `VITE_API_BASE_URL` é lida **na hora do build**. Se mudar na Vercel, faça um novo deploy.

### Docker Compose

Copie `.env.example` para `.env` e preencha `DB_PASSWORD` e `JWT_SECRET` (o `.env` não deve ir para o Git).

---

## 5. Banco de dados

O Hibernate cria e atualiza as tabelas sozinho (`spring.jpa.hibernate.ddl-auto=update`). Basta existir o banco vazio.

### Opção A: TiDB Cloud (usada em produção)

1. Crie um cluster gratuito em https://tidbcloud.com.
2. Em **Connect**, copie host, porta (`4000`), usuário e senha. O usuário tem o formato `PREFIXO.root`;
   **sem o prefixo a conexão é recusada** (`Missing user name prefix`).
3. O banco padrão é `test`. Se preferir outro, crie-o e ajuste o nome em `DB_URL`.
4. A conexão exige TLS: a URL padrão já traz `sslMode=VERIFY_IDENTITY`.
5. Se o cluster estiver pausado por inatividade, retome-o no painel.

### Opção B: MySQL local

```sql
CREATE DATABASE financeiro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Defina `DB_URL=jdbc:mysql://localhost:3306/financeiro`, `DB_USERNAME=root` e `DB_PASSWORD=<sua senha>`.

> **O XAMPP/MySQL local só é necessário na opção B.** Usando o TiDB hospedado, não precisa iniciá-lo.

---

## 6. Como rodar localmente

São **dois terminais**, um para o backend e outro para o frontend. O banco pode ser o TiDB hospedado
(nada para subir) ou um MySQL local.

### Opção A: manual

**Terminal 1: backend**

```bash
cd backend
cp src/main/resources/application-secrets.properties.example src/main/resources/application-secrets.properties
# edite o arquivo: DB_USERNAME, DB_PASSWORD, JWT_SECRET (e, se quiser, e-mail e GEMINI_API_KEY)
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run
```

A API sobe em `http://localhost:8081`. Se aparecer `Access denied ... using password: NO`, o arquivo de
segredos não foi encontrado ou `DB_PASSWORD` está vazia (veja a [seção 15](#15-solução-de-problemas)).

**Terminal 2: frontend**

```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`. Sem `.env`, o front aponta para `http://localhost:8081`. Para usar a API do Render
a partir do front local, crie `frontend/.env` com `VITE_API_BASE_URL=https://controle-financeiro-2026-backend.onrender.com` e inclua
`http://localhost:5173` em `CORS_ALLOWED_ORIGINS` no Render.

> Em desenvolvimento (`npm run dev`) o service worker **não é registrado** (e qualquer SW antigo é removido).
> Para testar o PWA, use `npm run build && npm run preview` (porta 4173).

### Opção B: Docker Compose (MySQL + back + front)

```bash
cp .env.example .env            # preencha DB_PASSWORD e JWT_SECRET
docker compose up --build
```

Front em `http://localhost:3000`, API em `http://localhost:8081`, MySQL em `localhost:3306`.

---

## 7. Deploy (TiDB + Render + Vercel)

Ordem sugerida: **banco → backend → frontend → ajustar CORS**.

### 7.1 Banco (TiDB Cloud)

Veja a [seção 5](#5-banco-de-dados). Anote host, usuário (com prefixo) e senha.

### 7.2 Backend (Render)

1. *New → Web Service* a partir do repositório.
2. **Root Directory:** `backend` · **Runtime:** Docker (usa `backend/Dockerfile`, build multi-estágio com JRE Alpine e usuário não-root).
3. *Environment*: cadastre `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS` (com a URL da Vercel),
   e, se for usar, `GEMINI_API_KEY`, `MAIL_USERNAME`, `SPRING_MAIL_PASSWORD`.
4. Faça o deploy e abra `https://controle-financeiro-2026-backend.onrender.com/swagger-ui/index.html` para conferir.

### 7.3 Frontend (Vercel)

1. *Add New → Project* a partir do repositório.
2. **Root Directory:** `frontend` · Framework: Vite · Build: `npm run build` · Output: `dist`.
3. *Environment Variables*: `VITE_API_BASE_URL=https://controle-financeiro-2026-backend.onrender.com`.
4. O `frontend/vercel.json` já cuida das rotas do SPA (rewrite para `index.html`) e dos cabeçalhos
   (cache imutável de `/assets`, `sw.js` sem cache, CSP e demais cabeçalhos de segurança).

### 7.4 Depois do deploy

- Confirme que o domínio da Vercel está em `CORS_ALLOWED_ORIGINS` no Render (sem barra no final).
- Se a API ficar em outro domínio que não `*.onrender.com`, ajuste também o `connect-src` da CSP em `frontend/vercel.json`.
- Faça login no link publicado e lance uma transação para validar o ciclo completo.

---

## 8. Tempo real (SSE) e notificações

**Quem é notificado.** Quando um membro cria, edita ou exclui uma transação, o backend avisa o **dono e todos os
membros** da carteira (`SseNotificacaoService.notificarMembrosCarteira`), em todas as abas que cada um tiver aberta.

**Onde a pessoa recebe.** O `AppLayout` mantém **uma conexão única** durante toda a sessão autenticada. Por isso
o aviso aparece **em qualquer tela** (Painel, Carteiras, Categorias, Relatórios, Alterar senha), inclusive com um modal aberto.

**O que o aviso mostra:** a **carteira** (título), **quem** fez e **o que** mudou.

Exemplo: Jorge compartilhou a carteira "Casa" com Ana.

| Quem age                                              | O que Jorge vê                                 | O que Ana vê (em qualquer tela)                                        |
| :---------------------------------------------------- | :---------------------------------------------- | :---------------------------------------------------------------------- |
| Jorge lança na carteira **pessoal** dele       | confirmação do próprio lançamento           | nada (ela não participa dessa carteira)                                |
| Jorge lança uma despesa na carteira **"Casa"** | confirmação do próprio lançamento           | **Casa**: *Jorge adicionou uma despesa: "Mercado" · R$ 150,50* |
| Ana edita ou exclui na **"Casa"**               | **Casa**: *Ana editou um lançamento…* | confirmação do próprio lançamento                                   |

Também geram aviso: criar/editar/excluir categoria, atualizar a carteira, adicionar/remover membro e mudar permissão
(a pessoa afetada vê, por exemplo, *"Jorge compartilhou esta carteira com você (editor)"*).

**Detalhes técnicos**

- O front usa `fetch()` com leitura de *stream*, e não `EventSource`, para enviar o token no cabeçalho
  `Authorization`. Assim **o token nunca vai na URL**, onde ficaria registrado em logs.
- Reconexão automática com espera crescente (importante porque o Render gratuito "acorda" devagar), vigia de
  conexão parada (o servidor envia um `ping` a cada 25 s) e reconexão imediata ao voltar a internet ou a aba ao foco.
- Se o servidor responder `401`, a sessão é encerrada e a pessoa volta ao login.
- Os avisos usam a camada superior do navegador (`popover`), então não ficam escondidos atrás de janelas modais.
- Quem faz a ação não recebe o aviso do evento (o servidor envia a todos; o front descarta o do próprio autor).

---

## 9. PWA

- **Instalável:** `manifest.webmanifest` com nome, `start_url`, `display: standalone`, ícones PNG 192/512, ícone
  *maskable* e atalhos (Painel, Relatórios, Carteiras). Ícone de iOS (`apple-touch-icon`) incluído.
  Instale pelo botão do navegador ou por **Conta → Instalar aplicativo**.
- **Funciona offline (`public/sw.js`):**
  | Recurso                         | Estratégia                                                                           |
  | :------------------------------ | :------------------------------------------------------------------------------------ |
  | Páginas (HTML)                 | rede primeiro; sem internet, abre a casca do app e, em último caso, `offline.html` |
  | `/assets/*` (JS/CSS com hash) | cache primeiro (o nome muda a cada build)                                             |
  | Ícones, fontes e manifest      | usa o cache e atualiza em segundo plano                                               |
  | API, login e SSE                | **nunca** passam pelo cache                                                     |
- **Sem dados financeiros em cache.** Só arquivos estáticos são guardados, então trocar de conta ou sair não deixa dados para trás.
- **Atualização:** quando há versão nova, aparece o aviso *"Há uma nova versão do aplicativo"* com o botão **Atualizar**
  (a troca não acontece sozinha, para não interromper um lançamento).
- **Aviso de offline:** uma faixa informa quando o aparelho está sem conexão.

**Como testar:** `npm run build && npm run preview`, abra `http://localhost:4173`, faça login, e no DevTools
(*Application → Service Workers*) marque **Offline** e recarregue: o app abre e mostra o aviso de sem conexão.
*Application → Manifest* deve listar os ícones sem erros.

---

## 10. Integração com IA (Google Gemini)

O backend consolida os números da carteira no período (taxa de poupança, categorias com mais gasto, ritmo diário,
distribuição entre membros), envia ao Gemini e devolve: **nota de saúde financeira (0–100)**, resumo executivo,
pontos fortes, pontos de atenção e recomendações. Aparece no **Painel** e nos **Relatórios** (botão *Gerar análise*).

**Como configurar a chave (gratuita, sem cartão):**

1. Acesse https://aistudio.google.com/app/apikey e entre com uma conta Google.
2. Clique em **Create API key** e copie a chave.
3. Informe-a ao backend:
   - **Local:** em `application-secrets.properties`, `GEMINI_API_KEY=sua_chave`
   - **Render:** variável de ambiente `GEMINI_API_KEY`
   - ou, no terminal: PowerShell `$env:GEMINI_API_KEY="sua_chave"` · Linux/macOS `export GEMINI_API_KEY=sua_chave`
4. Reinicie o backend. (Opcional: `GEMINI_MODEL` troca o modelo; padrão `gemini-flash-lite-latest`.)

A chave **fica só no backend** e nunca é enviada ao navegador. Sem chave, o card mostra "análise não ativada".

---

## 11. Documentação da API (Swagger / OpenAPI)

- **Swagger UI:** `http://localhost:8081/swagger-ui/index.html` (local) · `https://controle-financeiro-2026-backend.onrender.com/swagger-ui/index.html` (produção)
- **OpenAPI JSON:** `/v3/api-docs`

**Para testar rotas protegidas:** execute `POST /auth/login` (por exemplo com o usuário de demonstração), copie o
valor de `accessToken`, clique em **Authorize** e cole o token (sem a palavra `Bearer`).

---

## 12. Segurança (OWASP Top 10)

| Risco                                   | Medida adotada                                                                                                                                                                                                                                           |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A01 Broken Access Control**     | Todo endpoint de dados exige token. Cada operação confere se a pessoa é membro/dono/editor da carteira (`validarMembro`, `validarPapelDono`, `validarPermissaoEscrita`). As rotas `/user` só operam sobre a **própria conta**         |
| **A02 Cryptographic Failures**    | Senhas com **BCrypt**; tokens **JWT HS256** assinados com `JWT_SECRET`; comunicação TLS com o banco (`VERIFY_IDENTITY`) e HTTPS na Vercel/Render                                                                                       |
| **A03 Injection**                 | Spring Data JPA com consultas parametrizadas; validação de entrada com Bean Validation; React escapa o conteúdo exibido (XSS)                                                                                                                         |
| **A04 Insecure Design**           | Rate limit nas rotas de login, cadastro, "esqueci a senha" e redefinição (15 requisições/min por IP → `429`); código de recuperação gerado com `SecureRandom`                                                                                |
| **A05 Security Misconfiguration** | Cabeçalhos no backend (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`) e no frontend (os mesmos + **Content-Security-Policy**); CORS restrito às origens configuradas |
| **A07 Authentication Failures**   | Login responde sempre *"Credenciais inválidas."* (não revela se o e-mail existe); token com validade (8 h) e assinatura verificada em toda requisição; `401` encerra a sessão no front                                                          |
| **A09 Logging**                   | O token **não trafega mais na URL** do SSE (só no cabeçalho), evitando vazamento em logs                                                                                                                                                        |
| **Segredos**                      | Nenhuma credencial no repositório: banco, JWT, e-mail e chave da IA vêm de variáveis de ambiente ou do arquivo de segredos ignorado pelo Git                                                                                                          |

**Correções feitas na revisão de segurança**

- O token antigo tinha o formato `token_bearer_<id>_<uuid>` e o servidor só lia o `<id>`: qualquer pessoa podia **forjar um token e agir como outro usuário**.
  Agora o token é um JWT assinado (`TokenService`); alterar qualquer parte invalida a assinatura (coberto por `TokenServiceTest`).
- As rotas `/user` (listar, alterar e excluir usuários) eram **públicas**; agora exigem login e só atuam sobre a própria conta.
- O login aceitava o **próprio hash BCrypt como senha** (comparação direta com o valor salvo); a comparação em texto puro agora só vale para contas legadas sem hash.
- O login diferenciava "e-mail não encontrado" de "senha incorreta" (enumeração de usuários); agora a mensagem é única.
- `POST /auth/reset-password` (código de 6 dígitos) entrou no rate limit.

**Limitações conhecidas (e o que seria o próximo passo)**

- O token fica em `sessionStorage` (necessário para ter uma conta por aba). A CSP reduz o risco de XSS, mas não elimina; uma evolução seria *refresh token* em cookie `HttpOnly`.
- Não há revogação do token no servidor: "Sair" apaga o token do navegador, e ele continua válido até expirar (8 h).
- O rate limit é em memória e por IP (reinicia com o servidor e não é compartilhado entre instâncias); um Redis resolveria.
- O usuário de demonstração é criado também no ambiente publicado; remova o `DataInitializer` ou troque a senha depois da apresentação.
- `ddl-auto=update` é prático para o projeto; em produção real o ideal são migrações (Flyway).

---

## 13. Testes

```bash
cd backend
./mvnw test          # Windows: mvnw.cmd test
```

| Classe                      | O que cobre                                                                                                                                           |
| :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthServiceTest`         | cadastro (carteira inicial **vazia**, sem saldo inicial), BCrypt, e-mail duplicado, login, mensagem única de erro, recusa do hash como senha   |
| `TokenServiceTest`        | geração e validação de JWT; recusa token forjado, adulterado, expirado ou de outro segredo                                                        |
| `TransacaoServiceTest`    | criação de transações, permissão de escrita, relatório, taxa de poupança e **saldo total da carteira independente do período filtrado** |
| `CarteiraMembrosTest`     | dono altera a permissão de um membro sem informar e-mail; o dono nunca perde o posto; convite por e-mail só para quem ainda não é membro          |
| `AiServiceTest`           | status da IA, chave pendente e geração sem dados                                                                                                    |
| `BackendApplicationTests` | o contexto Spring sobe (H2 em memória, `src/test/resources`)                                                                                       |

No frontend, `npm run build` valida a compilação do projeto.

---

## 14. Decisões de projeto

- **SSE em vez de WebSocket.** O fluxo é só do servidor para o cliente (avisos). SSE é mais simples, usa HTTP comum
  (passa por proxies do Render/Vercel) e reconecta com facilidade. Para ainda poder enviar o cabeçalho `Authorization`,
  o front lê o stream com `fetch`.
- **Conexão SSE única na raiz do layout**, e não uma por tela: o aviso chega em qualquer página, sem duplicar conexões.
  As telas escutam eventos internos (`app:transacao-alterada`, `app:carteira-alterada`) e se atualizam.
- **JWT com `TokenService` próprio, só com a JDK (HmacSHA256).** O projeto usa apenas `spring-security-crypto`
  (para o BCrypt), sem Spring Security completo. Um serviço pequeno e testado evita uma dependência grande,
  e o `SessaoService` centraliza "quem está chamando", no lugar do código que se repetia em cada controller.
- **Sessão por aba (`sessionStorage`).** Permite duas contas em abas diferentes ao mesmo tempo (`localStorage` é
  compartilhado entre abas e a última conta logada sobrescreveria as outras). O custo: fechar a aba encerra a sessão.
  Uma aba **duplicada** herda a sessão da original (comportamento do navegador).
- **CSS próprio em vez de Tailwind/shadcn.** Um único `app.css` com tokens (cores, espaçamento, raios), tema claro/escuro,
  responsivo (barra lateral no desktop, barra inferior no celular) e regras de impressão. Os componentes (`components/ui`)
  são reutilizados em todas as telas, o que mantém a interface coerente e simples.
- **Service worker sem dados da API.** Cache só do que é estático; dados financeiros ficam sempre online e fora do cache.
- **Banco MySQL-compatível (TiDB Cloud).** Plano gratuito e compatível com o driver MySQL e o Hibernate já usados.
- **Camadas e DTOs.** Controllers só tratam HTTP; regras e permissões ficam nos services; entidades JPA não são expostas
  diretamente nas respostas mais sensíveis (login usa `LoginResponseDTO`/`UserResponseDTO`).
- **Configuração por variáveis de ambiente** (URL do banco, CORS, JWT, e-mail, IA): o mesmo código roda local, no Docker e no Render.

---

## 15. Solução de problemas

| Sintoma                                                      | Causa provável e solução                                                                                                                                                                                         |
| :----------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Access denied for user ... (using password: NO)`          | A senha chegou vazia: o `application-secrets.properties` não está em `src/main/resources` desta cópia do projeto, ou `DB_PASSWORD` está em branco. Rode `mvnw clean spring-boot:run` depois de corrigir |
| `Missing user name prefix`                                 | No TiDB Cloud o usuário deve ser `PREFIXO.root`, não só `root`                                                                                                                                               |
| `Access denied ... (using password: YES)`                  | Senha errada ou redefinida no TiDB. Gere uma nova em *Connect → Reset password* e atualize o arquivo local **e** o Render                                                                                  |
| Servidor não inicia: *"Defina jwt.secret (JWT_SECRET)…"* | Falta `JWT_SECRET` (mínimo 32 caracteres) no arquivo de segredos ou no Render                                                                                                                                    |
| Login "não responde" no link publicado                      | O Render dormiu; aguarde cerca de 1 minuto e tente de novo                                                                                                                                                          |
| Erro de CORS no navegador                                    | A URL do front não está em `CORS_ALLOWED_ORIGINS` (sem barra final)                                                                                                                                             |
| Logado de repente volta ao login                             | O token expirou (8 h) ou o servidor foi reiniciado com outro `JWT_SECRET`                                                                                                                                         |
| Não recebo notificações                                   | Confira se a bolinha **"Ao vivo"** está verde no Painel; no Render gratuito a conexão pode cair e reconecta sozinha                                                                                         |
| Interface antiga depois do deploy                            | O service worker serviu a versão em cache: use o botão **Atualizar** do aviso, ou *DevTools → Application → Clear storage*                                                                              |
| `npm run dev` mostra tela velha                            | Rode uma vez com o DevTools aberto e recarregue: o app remove service workers antigos em desenvolvimento                                                                                                            |
