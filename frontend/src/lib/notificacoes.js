import { formatarDinheiro } from "@/lib/format";

const PAPEIS = { EDITOR: "editor", VISUALIZADOR: "visualizador", DONO: "dono" };
const rotuloPapel = (papel) => PAPEIS[papel] || String(papel || "").toLowerCase();

const eu = (dados, meuId) => Number(dados.usuarioId) === Number(meuId);

/**
 * Transforma um evento do servidor numa notificação legível: { titulo, texto }.
 * titulo = qual carteira; texto = quem fez e o que mudou.
 *
 * Devolve null quando a pessoa é a autora da alteração: quem agiu já recebe a confirmação
 * da própria ação (toast de sucesso/erro). Só os OUTROS membros recebem o aviso do evento.
 */
export function descreverEvento(tipoEvento, dados, meuId) {
    if (!dados || Number(dados.autorId) === Number(meuId)) return null;

    const titulo = dados.carteiraNome || "Carteira compartilhada";
    const autor = dados.autorNome || "Um membro";

    if (tipoEvento === "transacao") {
        const receita = dados.tipo === "RECEITA";
        const valor = dados.valor != null ? formatarDinheiro(dados.valor) : "";
        const descricao = dados.descricao ? `“${dados.descricao}”` : "sem descrição";
        const detalhe = [descricao, valor].filter(Boolean).join(" · ");

        if (dados.acao === "CRIADA") return { titulo, texto: `${autor} adicionou ${receita ? "uma receita" : "uma despesa"}: ${detalhe}` };
        if (dados.acao === "ATUALIZADA") return { titulo, texto: `${autor} editou um lançamento: ${detalhe}` };
        return { titulo, texto: `${autor} excluiu um lançamento: ${detalhe}` };
    }

    // Eventos de carteira
    const alvo = dados.usuarioNome || "um membro";
    switch (dados.acao) {
        case "MEMBRO_ADICIONADO":
            return eu(dados, meuId)
                ? { titulo, texto: `${autor} compartilhou esta carteira com você (${rotuloPapel(dados.papel)})` }
                : { titulo, texto: `${autor} adicionou ${alvo} como ${rotuloPapel(dados.papel)}` };
        case "PAPEL_ALTERADO":
            return eu(dados, meuId)
                ? { titulo, texto: `${autor} alterou sua permissão para ${rotuloPapel(dados.papel)}` }
                : { titulo, texto: `${autor} alterou a permissão de ${alvo} para ${rotuloPapel(dados.papel)}` };
        case "MEMBRO_REMOVIDO":
            return eu(dados, meuId)
                ? { titulo, texto: `${autor} removeu você desta carteira` }
                : { titulo, texto: `${autor} removeu ${alvo} da carteira` };
        case "CARTEIRA_ATUALIZADA":
            return { titulo, texto: `${autor} atualizou os dados da carteira` };
        case "CATEGORIA_CRIADA":
            return { titulo, texto: `${autor} criou a categoria “${dados.nome}”` };
        case "CATEGORIA_ATUALIZADA":
            return { titulo, texto: `${autor} editou a categoria “${dados.nome}”` };
        case "CATEGORIA_EXCLUIDA":
            return { titulo, texto: `${autor} excluiu a categoria${dados.nome ? ` “${dados.nome}”` : ""}` };
        default:
            return { titulo, texto: `${autor} alterou esta carteira` };
    }
}
