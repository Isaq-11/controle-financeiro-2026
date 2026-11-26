// Sessão do usuário, guardada POR ABA (sessionStorage).
//
// Por que sessionStorage e não localStorage: o localStorage é compartilhado por todas as abas do
// mesmo site, então logar uma segunda conta sobrescreveria a primeira em todas elas. O sessionStorage
// é isolado por aba, o que permite, por exemplo, Jorge numa aba e Ana em outra ao mesmo tempo.
//
// Segurança: o token é um JWT assinado pelo servidor com validade curta (8h por padrão). Fechar a aba
// encerra a sessão. Nada de token em localStorage, cookies ou na URL.

const CHAVE_SESSAO = "fin.sessao";
const CHAVE_AVISO = "fin.aviso";

// Versões antigas guardavam token/usuário em chaves soltas (inclusive em localStorage). Limpamos uma vez.
const CHAVES_LEGADAS = ["token_usuario", "dados_usuario"];
try {
    CHAVES_LEGADAS.forEach((k) => {
        sessionStorage.removeItem(k);
        localStorage.removeItem(k);
    });
} catch { /* armazenamento indisponível */ }

const decodificarPayload = (token) => {
    try {
        const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    } catch {
        return null;
    }
};

// Só lê a data de expiração para não manter sessão morta; quem decide se o token vale é o servidor.
export const expiracaoDoToken = (token) => {
    const payload = decodificarPayload(token);
    return payload?.exp ? payload.exp * 1000 : null;
};

export function lerSessao() {
    try {
        const bruto = sessionStorage.getItem(CHAVE_SESSAO);
        if (!bruto) return null;
        const sessao = JSON.parse(bruto);
        const exp = sessao?.token ? expiracaoDoToken(sessao.token) : null;
        if (!sessao?.token || !sessao?.usuario?.id || !exp || exp <= Date.now()) {
            limparSessao();
            return null;
        }
        return sessao;
    } catch {
        limparSessao();
        return null;
    }
}

export const obterToken = () => lerSessao()?.token ?? null;

export function salvarSessao(token, usuario) {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ token, usuario }));
}

export function limparSessao() {
    try {
        sessionStorage.removeItem(CHAVE_SESSAO);
    } catch { /* ignorar */ }
}

// Mensagem exibida na tela de login após uma saída forçada (ex.: sessão expirada).
export const definirAviso = (texto) => {
    try { sessionStorage.setItem(CHAVE_AVISO, texto); } catch { /* ignorar */ }
};

export const consumirAviso = () => {
    try {
        const texto = sessionStorage.getItem(CHAVE_AVISO);
        sessionStorage.removeItem(CHAVE_AVISO);
        return texto || "";
    } catch {
        return "";
    }
};
