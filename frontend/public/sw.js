/* Service Worker — Finanças (PWA)
 *
 * Objetivo: abrir o app mesmo sem internet (casca do aplicativo e arquivos estáticos em cache)
 * SEM nunca guardar dados financeiros. Por isso:
 *   - só interceptamos requisições GET da MESMA origem (o front); a API fica em outro domínio e nem passa por aqui;
 *   - mesmo que a API fosse da mesma origem, /api/, /auth/ e o stream SSE são ignorados de propósito;
 *   - nada que dependa do usuário logado entra em cache (assim, trocar de conta não vaza dados).
 *
 * Estratégias:
 *   navegação (HTML)        -> rede primeiro; offline cai em /index.html (SPA) e, por fim, /offline.html
 *   /assets/* (com hash)    -> cache primeiro (o nome do arquivo muda a cada build, então é imutável)
 *   ícones, fontes, manifest-> devolve o cache e atualiza em segundo plano (stale-while-revalidate)
 */
const VERSAO = "v4";
const CACHE_CASCA = `financas-casca-${VERSAO}`;
const CACHE_ASSETS = `financas-assets-${VERSAO}`;
const LIMITE_ASSETS = 80;

const PRECACHE = [
  "/",
  "/index.html",
  "/offline.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE_CASCA).then((cache) => cache.addAll(PRECACHE)));
  // Não chamamos skipWaiting() aqui: a nova versão espera a pessoa aceitar a atualização
  // (mensagem SKIP_WAITING), para não trocar o código no meio de um lançamento.
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const nomes = await caches.keys();
      await Promise.all(
        nomes
          .filter((n) => n.startsWith("financas-") && n !== CACHE_CASCA && n !== CACHE_ASSETS)
          .map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (evento) => {
  if (evento.data && evento.data.type === "SKIP_WAITING") self.skipWaiting();
});

const ehRotaDeApi = (url) =>
  url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/") || url.pathname === "/stream";

async function limitar(nomeCache, maximo) {
  const cache = await caches.open(nomeCache);
  const chaves = await cache.keys();
  if (chaves.length > maximo) await Promise.all(chaves.slice(0, chaves.length - maximo).map((c) => cache.delete(c)));
}

async function navegacao(request) {
  try {
    const resposta = await fetch(request);
    if (resposta.ok) {
      // Toda rota do SPA devolve o mesmo index.html, então guardamos uma cópia só
      const cache = await caches.open(CACHE_CASCA);
      cache.put("/index.html", resposta.clone());
    }
    return resposta;
  } catch {
    const cache = await caches.open(CACHE_CASCA);
    return (await cache.match("/index.html")) || (await cache.match("/offline.html")) || Response.error();
  }
}

async function cachePrimeiro(request) {
  const cache = await caches.open(CACHE_ASSETS);
  const guardado = await cache.match(request);
  if (guardado) return guardado;
  const resposta = await fetch(request);
  if (resposta.ok) {
    cache.put(request, resposta.clone());
    limitar(CACHE_ASSETS, LIMITE_ASSETS);
  }
  return resposta;
}

async function guardarEAtualizar(request) {
  const cache = await caches.open(CACHE_CASCA);
  const guardado = await cache.match(request);
  const rede = fetch(request)
    .then((resposta) => {
      if (resposta.ok) cache.put(request, resposta.clone());
      return resposta;
    })
    .catch(() => null);
  return guardado || (await rede) || Response.error();
}

self.addEventListener("fetch", (evento) => {
  const request = evento.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || ehRotaDeApi(url)) return; // API e terceiros: direto na rede
  if (request.headers.has("range")) return;

  if (request.mode === "navigate") {
    evento.respondWith(navegacao(request));
  } else if (url.pathname.startsWith("/assets/")) {
    evento.respondWith(cachePrimeiro(request));
  } else if (/\.(png|svg|ico|webmanifest|woff2?)$/.test(url.pathname)) {
    evento.respondWith(guardarEAtualizar(request));
  }
});
