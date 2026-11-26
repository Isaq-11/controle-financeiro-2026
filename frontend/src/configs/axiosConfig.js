import axios from "axios";
import { obterToken } from "@/services/sessionStore";

export const EVENTO_SESSAO_INVALIDA = "auth:sessao-invalida";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8081",
    headers: {
        "Content-Type": "application/json",
    },
});

// O token é lido a cada requisição, da sessão DESTA aba.
api.interceptors.request.use((config) => {
    const token = obterToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// 401 fora do login = token expirado ou inválido: avisa o AuthProvider para encerrar a sessão.
api.interceptors.response.use(
    (resposta) => resposta,
    (erro) => {
        const url = erro.config?.url || "";
        const ehTentativaDeLogin = url.includes("/auth/login");
        if (erro.response?.status === 401 && !ehTentativaDeLogin && obterToken()) {
            window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_INVALIDA));
        }
        return Promise.reject(erro);
    }
);

export default api;
