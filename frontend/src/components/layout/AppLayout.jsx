import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { BarChart3, LayoutDashboard, Tag, Users, Wallet } from "lucide-react";
import { useAuth } from "@/services/AuthContext";
import { conectarEventosSse } from "@/services/SseService";
import { useToast } from "@/components/ui/feedback-provider";
import { descreverEvento } from "@/lib/notificacoes";
import { EVENTO_SESSAO_INVALIDA } from "@/configs/axiosConfig";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { usePwaUpdate } from "@/hooks/usePwaUpdate";
import { APP_NAME } from "@/lib/brand";
import AccountMenu from "./AccountMenu";

// Quatro áreas do sistema disponíveis na barra lateral (desktop) e inferior (mobile)
const NAVEGACAO = [
    { to: "/dashboard", rotulo: "Painel", icone: LayoutDashboard },
    { to: "/carteiras", rotulo: "Carteiras", icone: Users },
    { to: "/categorias", rotulo: "Categorias", icone: Tag },
    { to: "/relatorios", rotulo: "Relatórios", icone: BarChart3 },
];

const Marca = () => (
    <Link to="/dashboard" className="brand">
        <span className="brand__mark">
            <Wallet className="icon icon--sm" aria-hidden="true" />
        </span>
        {APP_NAME}
    </Link>
);

export default function AppLayout() {
    const { usuarioLogado, realizarLogout } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const [conectadoSse, setConectadoSse] = useState(false);
    const online = useOnlineStatus();
    const { atualizacaoDisponivel, atualizar } = usePwaUpdate();

    const sair = () => {
        realizarLogout();
        navigate("/login");
    };

    // Conexão em tempo real única, mantida em TODAS as telas autenticadas: quem está numa carteira
    // compartilhada é avisado das alterações dos outros membros em qualquer página em que estiver.
    useEffect(() => {
        const token = usuarioLogado?.token;
        const meuId = usuarioLogado?.id;
        if (!token) return undefined;

        const avisar = (tipo, dados) => {
            const aviso = descreverEvento(tipo, dados, meuId);
            if (aviso) toast.info(aviso);
        };

        const encerrarSse = conectarEventosSse(token, {
            onStatus: setConectadoSse,
            onTransacaoAlterada: (dados) => {
                // Telas abertas atualizam seus números sem recarregar a página
                window.dispatchEvent(new CustomEvent("app:transacao-alterada", { detail: dados }));
                avisar("transacao", dados);
            },
            onCarteiraAlterada: (dados) => {
                window.dispatchEvent(new CustomEvent("app:carteira-alterada", { detail: dados }));
                avisar("carteira", dados);
            },
            // Voltou depois de uma queda: eventos podem ter sido perdidos, então as telas recarregam
            onReconectado: () => window.dispatchEvent(new CustomEvent("app:carteira-alterada", { detail: { reconectado: true } })),
            // Servidor recusou o token: a sessão acabou
            onNaoAutorizado: () => window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_INVALIDA)),
        });

        return () => encerrarSse();
    }, [usuarioLogado?.id, usuarioLogado?.token, toast]);

    return (
        <div className="shell">
            <aside className="sidebar">
                <div>
                    <Marca />
                    <nav className="nav" aria-label="Principal">
                        {NAVEGACAO.map(({ to, rotulo, icone: Icone }) => (
                            <NavLink key={to} to={to} className="nav__link">
                                <Icone className="icon" aria-hidden="true" />
                                {rotulo}
                            </NavLink>
                        ))}
                    </nav>
                </div>
                <AccountMenu variant="sidebar" onLogout={sair} />
            </aside>

            <header className="topbar">
                <Marca />
                <AccountMenu variant="compact" onLogout={sair} />
            </header>

            <main className="shell__main">
                <div className="page">
                    {!online && (
                        <div className="statusbar" role="status">
                            Você está sem conexão. Os dados voltam a carregar quando a internet retornar.
                        </div>
                    )}
                    {atualizacaoDisponivel && (
                        <div className="statusbar statusbar--info" role="status">
                            Há uma nova versão do aplicativo.
                            <button type="button" className="btn btn--secondary btn--sm" onClick={atualizar}>
                                Atualizar
                            </button>
                        </div>
                    )}
                    <Outlet context={{ conectadoSse }} />
                </div>
            </main>

            <nav className="tabbar" aria-label="Principal">
                {NAVEGACAO.map(({ to, rotulo, icone: Icone }) => (
                    <NavLink key={to} to={to} className="tabbar__link">
                        <Icone className="icon" aria-hidden="true" />
                        {rotulo}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
}
