import { useSyncExternalStore } from "react";

const assinar = (fn) => {
    window.addEventListener("online", fn);
    window.addEventListener("offline", fn);
    return () => {
        window.removeEventListener("online", fn);
        window.removeEventListener("offline", fn);
    };
};

// true quando o navegador acredita estar conectado.
export const useOnlineStatus = () => useSyncExternalStore(assinar, () => navigator.onLine, () => true);
