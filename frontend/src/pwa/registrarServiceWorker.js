// Registro do Service Worker e aviso de nova versão.
// Só roda no build de produção: em desenvolvimento um SW antigo serviria arquivos velhos do Vite,
// então aqui ele é removido para evitar justamente isso.

let registro = null;
let atualizacaoPendente = false;
const ouvintes = new Set();

const avisar = () => ouvintes.forEach((fn) => fn());

export const aguardandoAtualizacao = () => atualizacaoPendente;

export const assinarAtualizacao = (fn) => {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
};

// Pede ao SW novo para assumir; a página recarrega quando a troca acontecer.
export const aplicarAtualizacao = () => {
    registro?.waiting?.postMessage({ type: "SKIP_WAITING" });
};

export function registrarServiceWorker() {
    if (!("serviceWorker" in navigator)) return;

    if (!import.meta.env.PROD) {
        navigator.serviceWorker.getRegistrations().then((lista) => lista.forEach((r) => r.unregister()));
        if (window.caches) caches.keys().then((nomes) => nomes.filter((n) => n.startsWith("financas-")).forEach((n) => caches.delete(n)));
        return;
    }

    window.addEventListener("load", async () => {
        try {
            registro = await navigator.serviceWorker.register("/sw.js");

            const marcarSeEstiverEsperando = () => {
                if (registro.waiting && navigator.serviceWorker.controller) {
                    atualizacaoPendente = true;
                    avisar();
                }
            };
            marcarSeEstiverEsperando();

            registro.addEventListener("updatefound", () => {
                const novo = registro.installing;
                novo?.addEventListener("statechange", () => {
                    if (novo.state === "installed") marcarSeEstiverEsperando();
                });
            });

            // Verifica atualizações de tempos em tempos e quando a aba volta ao foco
            const verificar = () => registro.update().catch(() => {});
            setInterval(verificar, 60 * 60 * 1000);
            document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && verificar());
        } catch (erro) {
            console.warn("[PWA] Não foi possível registrar o Service Worker:", erro);
        }
    });

    let recarregando = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (recarregando) return;
        recarregando = true;
        window.location.reload();
    });
}
