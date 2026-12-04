import { cn } from "@/lib/utils";
import { formatarDinheiro } from "@/lib/format";

// tone: income | expense (cor só quando o valor carrega significado)
export function Stat({ label, value, tone, note }) {
    return (
        <div className="stat">
            <span className="stat__label">{label}</span>
            <span className={cn("stat__value num", tone === "income" && "is-income", tone === "expense" && "is-expense")}>{value}</span>
            {note && <span className="stat__note">{note}</span>}
        </div>
    );
}

// Número de destaque da tela inicial: o saldo, com entradas, saídas e saldo do período logo abaixo.
// O saldo é sempre o TOTAL da carteira. Receitas, despesas e saldo abaixo seguem o período escolhido (`periodo`).
export function BalanceHero({ saldo, receitas, despesas, saldoPeriodo, periodo, label = "Saldo atual" }) {
    const negativo = Number(saldo) < 0;
    const saldoDoPeriodo = saldoPeriodo ?? (Number(receitas || 0) - Number(despesas || 0));
    const periodoNegativo = Number(saldoDoPeriodo) < 0;
    const periodoPositivo = Number(saldoDoPeriodo) > 0;

    return (
        <div className="balance">
            <span className="balance__label">{label}</span>
            <span className={cn("balance__value num", negativo && "is-expense")}>{formatarDinheiro(saldo)}</span>
            <div className="balance__period">
                {periodo && <p className="balance__caption">Movimentação do período: {periodo}</p>}
                <div className="flow">
                    <div className="flow__item">
                        <span className="flow__label">Receitas</span>
                        <span className="flow__value num is-income">{formatarDinheiro(receitas)}</span>
                    </div>
                    <div className="flow__item">
                        <span className="flow__label">Despesas</span>
                        <span className="flow__value num is-expense">{formatarDinheiro(despesas)}</span>
                    </div>
                    <div className="flow__item">
                        <span className="flow__label">Saldo do período</span>
                        <span className={cn("flow__value num", periodoPositivo && "is-income", periodoNegativo && "is-expense")}>
                            {formatarDinheiro(saldoDoPeriodo)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
