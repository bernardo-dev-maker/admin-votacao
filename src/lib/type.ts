// ============================================================
// TIPOS DO ADMIN
// ============================================================

// ─── Auth ───
export type UserRole = 'Eleitor' | 'Admin' | 'Caixa' | 'Urna' | 'Plataforma';

export interface LoginResponse {
    name: string;
    role: UserRole;
    token: string;
}

export interface TokenPayload {
    nameid: string;
    email: string;
    unique_name: string;
    role: UserRole;
    nbf: number;
    exp: number;
    iat: number;
}

// ─── Eventos ───
export type EventoStatus = 'DRAFT' | 'ACTIVE' | 'FINISHED';

export interface Evento {
    id: string;
    name: string;
    description: string | null;
    status: EventoStatus;
    createdByUserId: string;
    createdAt: string;
    finishedAt: string | null;
}

export interface EventListItem {
    id: string;
    name: string;
    description: string | null;
    status: EventoStatus;
    createdAt: string;
    finishedAt: string | null;
    totalGladiators: number;
    totalVotes: number;
    totalVoters: number;
    winnerStageName: string | null;
}

// ─── Gladiadores ───
export interface Gladiador {
    id: number;
    eventId: string;
    name: string;
    stageName: string;
    photoUrl: string | null;
    totalVotes?: number;
}

// ─── Usuários ───
export interface UserListItem {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
    createdAt: string;
}

// ─── Limites do Caixa ───
export interface CaixaLimitItem {
    userId: string;
    name: string;
    email: string;
    limiteHoje: number;
    emitidosHoje: number;
    saldoDisponivel: number;
}

// ─── Auditoria ───
export interface TokenAuditItem {
    id: string;
    token: string;
    status: string;
    quantity: number;
    totalPrice: number;
    createdAt: string;
    expiresAt: string;
    createdByName: string | null;
    createdByEmail: string | null;
    usedAt: string | null;
    usedByName: string | null;
    usedByEmail: string | null;
    votedForId: number | null;
    votedForName: string | null;
    votedForStageName: string | null;
}

// ─── Financeiro ───
export interface Periodo {
    inicio: string;
    fim: string;
}

export interface TotaisFinanceiros {
    vendasKz: number;
    tokensEmitidos: number;
    votosVendidos: number;
    caixasAtivos: number;
}

export interface FinancePorCaixa {
    userId: string;
    name: string;
    vendasKz: number;
    tokens: number;
    votos: number;
}

export interface FinancePorDia {
    data: string;
    vendasKz: number;
    tokens: number;
    votos: number;
}

export interface FinancePorEvento {
    eventId: string;
    name: string;
    vendasKz: number;
    tokens: number;
    votos: number;
}

export interface FinanceReport {
    periodo: Periodo;
    totais: TotaisFinanceiros;
    porCaixa: FinancePorCaixa[];
    porDia: FinancePorDia[];
    porEvento: FinancePorEvento[];
}

// ─── Comissões ───
export interface CommissionHistoryItem {
    ano: number;
    mes: number;
    totalVendido: number;
    percentual: number;
    valorComissao: number;
    status: 'PENDING' | 'PAID';
    paidAt: string | null;
}

export interface CommissionReport {
    ano: number;
    mes: number;
    percentualAtual: number;
    totalVendido: number;
    valorComissao: number;
    status: 'PENDING' | 'PAID';
    paidAt: string | null;
    historico: CommissionHistoryItem[];
}


// ─── Health ───
export interface HealthResponse {
    status: 'healthy' | 'unhealthy';
    checks: {
        api: { ok: boolean; uptimeSeconds: number };
        database: { ok: boolean; latencyMs?: number; error?: string };
    };
    timestamp: string;
}

// ─── Activity ───
export type ActivityType = 'TOKEN_CREATED' | 'VOTE_CAST' | 'LIMIT_CHANGED';

export interface ActivityItem {
    id: string;
    type: ActivityType;
    icon: string;
    description: string;
    amount: number | null;
    amountLabel: string | null;
    createdAt: string;
}

// ─── Daily Summary ───
export interface DailyComparison {
    totalTokensIssued: number;
    totalVotesIssued: number;
    totalRevenue: number;
    tokensDeltaPct: number;
    votesDeltaPct: number;
    revenueDeltaPct: number;
}

export interface HourlyFinance {
    hour: number;
    totalTokens: number;
    totalVotes: number;
    totalRevenue: number;
}

export interface DailySummary {
    date: string;
    operatorUserId: string | null;
    totalTokensIssued: number;
    totalVotesIssued: number;
    totalRevenue: number;
    comparison: DailyComparison | null;
    hourly: HourlyFinance[];
}


// ─── Comissão ───
export interface ComissaoAcumulados {
    totalBruto: number;
    totalPlataforma: number;
    totalLiga: number;
    totalPago: number;
    totalPendente: number;
    percentualAtual: number;
}

export interface CicloComissao {
    dataInicio: string;
    dataFim: string;
    totalVendido: number;
    totalTokens: number;
    totalVotos: number;
    percentualAtual: number;
    valorComissao: number;
}

export interface HistoricoCiclo {
    id: number;
    dataInicio: string;
    dataFim: string;
    totalVendido: number;
    percentual: number;
    valorComissao: number;
    status: string;
    paidAt: string | null;
}