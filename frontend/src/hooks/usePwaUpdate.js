import { useSyncExternalStore } from "react";
import { aguardandoAtualizacao, aplicarAtualizacao, assinarAtualizacao } from "@/pwa/registrarServiceWorker";

// Indica que há uma versão nova do app esperando e permite aplicá-la.
export function usePwaUpdate() {
    const disponivel = useSyncExternalStore(assinarAtualizacao, aguardandoAtualizacao, () => false);
    return { atualizacaoDisponivel: disponivel, atualizar: aplicarAtualizacao };
}
