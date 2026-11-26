const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

const ESPERA_MAXIMA_MS = 30000;
const LIMITE_SEM_SINAL_MS = 70000; // o servidor envia um "ping" a cada 25 s

/**
 * Conexão em tempo real (SSE) com o backend.
 *
 * Usa fetch() em vez de EventSource por dois motivos:
 *  1. EventSource não envia o cabeçalho Authorization; a alternativa seria colocar o token na URL
 *     (?token=...), onde ele ficaria registrado em logs e históricos. Aqui o token vai no cabeçalho.
 *  2. EventSource desiste para sempre se o servidor responder erro (por exemplo, o Render acordando).
 *     Aqui reconectamos sozinhos, com espera crescente.
 *
 * callbacks: onStatus(bool), onConectado(), onReconectado(), onTransacaoAlterada(dados),
 *            onCarteiraAlterada(dados), onNaoAutorizado()
 * Retorna a função que encerra a conexão.
 */
export function conectarEventosSse(token, callbacks = {}) {
    if (!token) {
        callbacks.onStatus?.(false);
        return () => {};
    }

    let encerrado = false;
    let tentativa = 0;
    let jaConectou = false;
    let controlador = null;
    let timerReconexao = null;
    let ultimoSinal = Date.now();

    const despachar = (bloco) => {
        let evento = "message";
        const dados = [];
        for (const linha of bloco.split("\n")) {
            if (!linha || linha.startsWith(":")) continue; // comentário/heartbeat
            const separador = linha.indexOf(":");
            const campo = separador === -1 ? linha : linha.slice(0, separador);
            const valor = separador === -1 ? "" : linha.slice(separador + 1).replace(/^ /, "");
            if (campo === "event") evento = valor;
            else if (campo === "data") dados.push(valor);
        }
        if (!dados.length) return;
        const texto = dados.join("\n");

        try {
            if (evento === "transacao-alterada") callbacks.onTransacaoAlterada?.(JSON.parse(texto));
            else if (evento === "carteira-alterada") callbacks.onCarteiraAlterada?.(JSON.parse(texto));
            else if (evento === "conectado") callbacks.onConectado?.(texto);
        } catch (erro) {
            console.error(`[SSE] Evento "${evento}" inválido:`, erro);
        }
    };

    const agendarReconexao = () => {
        if (encerrado) return;
        const espera = Math.min(ESPERA_MAXIMA_MS, 1000 * 2 ** tentativa) + Math.random() * 500;
        tentativa += 1;
        timerReconexao = window.setTimeout(ouvir, espera);
    };

    async function ouvir() {
        if (encerrado) return;
        controlador = new AbortController();
        ultimoSinal = Date.now();

        try {
            const resposta = await fetch(`${API_BASE_URL}/api/v1/stream`, {
                headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
                cache: "no-store",
                signal: controlador.signal,
            });

            if (resposta.status === 401 || resposta.status === 403) {
                encerrado = true;
                callbacks.onStatus?.(false);
                callbacks.onNaoAutorizado?.();
                return;
            }
            if (!resposta.ok || !resposta.body) throw new Error(`HTTP ${resposta.status}`);

            tentativa = 0;
            callbacks.onStatus?.(true);
            if (jaConectou) callbacks.onReconectado?.(); // perdemos eventos enquanto offline: as telas recarregam
            jaConectou = true;

            const leitor = resposta.body.getReader();
            const decodificador = new TextDecoder("utf-8");
            let buffer = "";

            for (;;) {
                const { value, done } = await leitor.read();
                if (done) break;
                ultimoSinal = Date.now();
                buffer += decodificador.decode(value, { stream: true }).replace(/\r\n/g, "\n");

                let fim;
                while ((fim = buffer.indexOf("\n\n")) !== -1) {
                    despachar(buffer.slice(0, fim));
                    buffer = buffer.slice(fim + 2);
                }
            }
        } catch {
            if (encerrado) return;
        }

        callbacks.onStatus?.(false);
        agendarReconexao();
    }

    // Conexão "meio morta" (rede trocou, aparelho dormiu): sem sinal por muito tempo, derruba e reconecta
    const vigia = window.setInterval(() => {
        if (!encerrado && Date.now() - ultimoSinal > LIMITE_SEM_SINAL_MS) controlador?.abort();
    }, 15000);

    // Voltou a internet ou a aba ficou visível: reconecta já, sem esperar o relógio
    const reconectarAgora = () => {
        if (encerrado) return;
        if (document.visibilityState === "hidden") return;
        if (timerReconexao) {
            window.clearTimeout(timerReconexao);
            timerReconexao = null;
            tentativa = 0;
            ouvir();
        }
    };
    window.addEventListener("online", reconectarAgora);
    document.addEventListener("visibilitychange", reconectarAgora);

    callbacks.onStatus?.(false);
    ouvir();

    return () => {
        encerrado = true;
        window.clearInterval(vigia);
        window.clearTimeout(timerReconexao);
        window.removeEventListener("online", reconectarAgora);
        document.removeEventListener("visibilitychange", reconectarAgora);
        controlador?.abort();
        callbacks.onStatus?.(false);
    };
}

export default conectarEventosSse;
