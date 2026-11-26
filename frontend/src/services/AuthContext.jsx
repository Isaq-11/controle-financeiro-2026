import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { EVENTO_SESSAO_INVALIDA } from "../configs/axiosConfig";
import { definirAviso, expiracaoDoToken, lerSessao, limparSessao, salvarSessao } from "./sessionStore";

const AuthContext = createContext();

const MENSAGEM_EXPIRADA = "Sua sessão expirou. Entre novamente para continuar.";

const extrairMensagem = (error, padrao) =>
    error.response?.data?.mensagem || error.response?.data?.message || error.message || padrao;

export const AuthProvider = ({ children }) => {
    // A sessão é lida de forma síncrona no boot DESTA aba: sem piscar a tela de login ao recarregar.
    const [sessao, setSessao] = useState(lerSessao);

    const usuarioLogado = useMemo(
        () => (sessao ? { ...sessao.usuario, token: sessao.token } : null),
        [sessao]
    );

    const encerrarSessao = useCallback((aviso) => {
        limparSessao();
        if (aviso) definirAviso(aviso);
        setSessao(null);
    }, []);

    // Servidor respondeu 401 em qualquer chamada -> sessão inválida/expirada
    useEffect(() => {
        const aoInvalidar = () => encerrarSessao(MENSAGEM_EXPIRADA);
        window.addEventListener(EVENTO_SESSAO_INVALIDA, aoInvalidar);
        return () => window.removeEventListener(EVENTO_SESSAO_INVALIDA, aoInvalidar);
    }, [encerrarSessao]);

    // Encerra sozinho quando o token vence (mesmo com a aba parada)
    useEffect(() => {
        if (!sessao) return undefined;
        const restante = (expiracaoDoToken(sessao.token) ?? 0) - Date.now();
        const timer = window.setTimeout(() => encerrarSessao(MENSAGEM_EXPIRADA), Math.min(Math.max(restante, 0), 2 ** 31 - 1));
        return () => window.clearTimeout(timer);
    }, [sessao, encerrarSessao]);

    // Confirma com o servidor, em segundo plano, que o token guardado ainda vale
    // (não bloqueia a tela: o Render gratuito pode levar um minuto para acordar).
    useEffect(() => {
        if (sessao) api.get("/api/v1/users/me").catch(() => { /* 401 é tratado pelo interceptor */ });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const realizarLogin = async (email, password) => {
        try {
            const { data } = await api.post("/auth/login", { email, password });
            const usuario = data.usuario || data.user || {};
            const token = data.accessToken || data.token;

            if (!usuario.id || !token) {
                throw new Error("Resposta de login inválida do servidor.");
            }

            const dadosUsuario = { id: usuario.id, nome: usuario.name || usuario.nome, email: usuario.email };
            salvarSessao(token, dadosUsuario);
            setSessao({ token, usuario: dadosUsuario });
            return true;
        } catch (error) {
            throw new Error(extrairMensagem(error, "Credenciais inválidas."));
        }
    };

    const realizarCadastro = async (nome, email, password) => {
        try {
            const resposta = await api.post("/auth/register", { name: nome, email, password });
            return resposta.data;
        } catch (error) {
            throw new Error(extrairMensagem(error, "Erro ao realizar cadastro."));
        }
    };

    const alterarSenhaAtual = async (currentPassword, newPassword) => {
        try {
            const resposta = await api.patch("/api/v1/users/me/password", { currentPassword, newPassword });
            return resposta.data;
        } catch (error) {
            throw new Error(extrairMensagem(error, "Erro ao alterar a senha."));
        }
    };

    const realizarLogout = () => encerrarSessao();

    return (
        <AuthContext.Provider
            value={{
                usuarioLogado,
                carregando: false,
                carregandoInicial: false,
                realizarLogin,
                realizarCadastro,
                alterarSenhaAtual,
                realizarLogout,
                estaAutenticado: !!usuarioLogado,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
