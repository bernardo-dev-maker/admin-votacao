// ============================================================
// CAMADA DE API — Admin
// ============================================================

import type {
    LoginResponse,
    EventListItem,
    Gladiador,
    UserListItem,
    CaixaLimitItem,
    TokenAuditItem,
    FinanceReport,
    CommissionReport,
    HealthResponse, 
    ActivityItem,  
    DailySummary,
    ComissaoAcumulados,
    CicloComissao,
    HistoricoCiclo,

} from './type';
import { session } from './session';
import { formatNumber, formatDateTime } from '../lib/format';

const API_URL =  'https://votacao-api-production.up.railway.app';

// ─── ApiError ───

export class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = 'ApiError';
    }
}

// ─── Helper ───

async function request<T>(
    path: string,
    options: RequestInit = {},
): Promise<T> {
    const token = session.getToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) ?? {}),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${API_URL}${path}`, { ...options, headers });

    if (!response.ok) {
        let message = `Erro ${response.status}`;
        try {
            const erro = await response.json();
            if (erro?.message) message = erro.message;
            else if (erro?.title) message = erro.title;
        } catch { }
        throw new ApiError(message, response.status);
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
}

// ─── API ───

export const api = {
    // ── Auth ──
    async login(email: string, password: string): Promise<LoginResponse> {
        return request<LoginResponse>('/api/Auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    },

    // ── Eventos ──
    async getEventos(status?: string): Promise<EventListItem[]> {
        const qs = status ? `?status=${status}` : '';
        return request<EventListItem[]>(`/api/Events${qs}`);
    },


    // ── Health ──
    async getHealth(): Promise<HealthResponse> {
        return request<HealthResponse>('/api/Health');
    },

    // ── Activity ──
    async getActivityRecent(limit: number = 10): Promise<ActivityItem[]> {
        return request<ActivityItem[]>(`/api/Activity/recent?limit=${limit}`);
    },

    // ── Daily Summary ──
    async getDailySummary(
        date?: string,
        operatorUserId?: string,
    ): Promise<DailySummary> {
        const qs = new URLSearchParams();

        // Se a data não for passada, usa a data local do browser (formato YYYY-MM-DD)
        const dataFinal = date || new Date().toLocaleDateString('sv-SE'); // 'sv-SE' dá YYYY-MM-DD
        qs.set('date', dataFinal);

        if (operatorUserId) qs.set('operatorUserId', operatorUserId);

        // Adiciona o fuso horário do utilizador
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        qs.set('timeZoneId', timeZone);

        const query = qs.toString();
        return request<DailySummary>(
            `/api/Finance/daily-summary?${query}`,
        );
    },

    async criarEvento(dados: {
        name: string;
        description: string;
        createdByUserId: string;
    }): Promise<{ id: string }> {
        return request<{ id: string }>('/api/Events', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    async atualizarStatusEvento(id: string, status: string): Promise<void> {
        return request<void>(`/api/Events/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify(status),
        });
    },

    // ⬇️ NOVO — adicionar logo abaixo
    async deletarEvento(id: string): Promise<void> {
        return request<void>(`/api/Events/${id}`, {
            method: 'DELETE',
        });
    },

    // ── Gladiadores ──
    async getGladiadoresDoEvento(eventId: string): Promise<Gladiador[]> {
        return request<Gladiador[]>(`/api/Gladiator/event/${eventId}`);
    },

    async criarGladiador(dados: {
        eventId: string;
        name: string;
        stageName: string;
        photoUrl: string | null;
    }): Promise<{ id: number }> {
        return request<{ id: number }>('/api/Gladiator', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    async atualizarGladiador(
        id: number,
        dados: { name: string; stageName: string; photoUrl: string | null },
    ): Promise<void> {
        return request<void>(`/api/Gladiator/${id}`, {
            method: 'PUT',
            body: JSON.stringify(dados),
        });
    },


    async deletarGladiador(id: number): Promise<void> {
        return request<void>(`/api/Gladiator/${id}`, {
            method: 'DELETE',
        });
    },


    async uploadFotoGladiador(file: File): Promise<{ url: string }> {
        const token = session.getToken();
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${API_URL}/api/Gladiator/upload`, {
            method: 'POST',
            headers: {
                // ⚠️ NÃO colocar Content-Type aqui!
                // O browser define automaticamente com o boundary correto.
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: formData,
        });

        if (!response.ok) {
            let message = `Erro ${response.status}`;
            try {
                const erro = await response.json();
                if (erro?.message) message = erro.message;
            } catch { /* silencioso */ }
            throw new ApiError(message, response.status);
        }

        return (await response.json()) as { url: string };
    },


    // ── Usuários ──
    async getUsuarios(role?: string): Promise<UserListItem[]> {
        const qs = role ? `?role=${role}` : '';
        return request<UserListItem[]>(`/api/User${qs}`);
    },

    async criarUsuario(dados: {
        name: string;
        email: string;
        password: string;
        role: string;
    }): Promise<{ id: string }> {
        return request<{ id: string }>('/api/User', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    async ativarUsuario(id: string): Promise<void> {
        return request<void>(`/api/User/${id}/active`, { method: 'PUT' });
    },

    async inativarUsuario(id: string): Promise<void> {
        return request<void>(`/api/User/${id}/inactivate`, { method: 'PUT' });
    },


    async atualizarNomeUsuario(id: string, name: string): Promise<void> {
        return request<void>(`/api/User/${id}/name`, {
            method: 'PUT',
            body: JSON.stringify({ name }),
        });
    },

    // ── Limites ──
    async getLimites(date?: string): Promise<CaixaLimitItem[]> {
        const qs = date ? `?date=${date}` : '';
        return request<CaixaLimitItem[]>(`/api/controller/limites${qs}`);
    },

    async definirLimite(dados: {
        userId: string;
        maxVotesAllowed: number;
        adminUserId: string;
    }): Promise<void> {
        return request<void>('/api/controller/DefinirLimite', {
            method: 'POST',
            body: JSON.stringify(dados),
        });
    },

    // ── Auditoria ──
    async buscarTokens(query: string): Promise<TokenAuditItem[]> {
        return request<TokenAuditItem[]>(
            `/api/Token/buscar?q=${encodeURIComponent(query)}`,
        );
    },

    // ── Financeiro ──
    async getFinanceReport(params: {
        period?: string;
        date?: string;
        start?: string;
        end?: string;
        userId?: string;
        eventId?: string;
    }): Promise<FinanceReport> {
        const qs = new URLSearchParams();
        if (params.period) qs.set('period', params.period);
        if (params.date) qs.set('date', params.date);
        if (params.start) qs.set('start', params.start);
        if (params.end) qs.set('end', params.end);
        if (params.userId) qs.set('userId', params.userId);
        if (params.eventId) qs.set('eventId', params.eventId);

        // Adiciona o fuso horário dinâmico da máquina do operador
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        qs.set('timeZoneId', timeZone);

        return request<FinanceReport>(`/api/Finance/report?${qs.toString()}`);
    },

    // ── Comissões ──
    async getCommission(ano?: number, mes?: number): Promise<CommissionReport> {
        const qs = new URLSearchParams();
        if (ano) qs.set('year', String(ano));
        if (mes) qs.set('month', String(mes));
        const query = qs.toString();
        return request<CommissionReport>(`/api/Finance/commission${query ? '?' + query : ''}`);
    },

    async atualizarComissao(percentual: number): Promise<{ percentual: number }> {
        return request<{ percentual: number }>('/api/Finance/commission', {
            method: 'PUT',
            body: JSON.stringify({ percentual }),
        });
    },

    async marcarComissaoPaga(ano: number, mes: number): Promise<{ valorPago: number }> {
        return request<{ valorPago: number }>('/api/Finance/commission/paid', {
            method: 'PATCH',
            body: JSON.stringify({ ano, mes }),
        });
    },

    // ── Pricing ──
    async getPricing(): Promise<{ unitPricePerVote: number; updatedAt: string }> {
        return request<{ unitPricePerVote: number; updatedAt: string }>('/api/Finance/pricing');
    },

    async atualizarPricing(preco: number, adminUserId: string): Promise<void> {
        return request<void>(`/api/Finance/pricing?adminUser=${adminUserId}`, {
            method: 'PUT',
            body: JSON.stringify({ unitPricePerVote: preco }),
        });
    },


    async getPlacarParcial(eventId: string): Promise<Gladiador[]> {
        return request<Gladiador[]>(
            `/api/Votes/PlacarParcial?eventId=${eventId}`,
        );
    },



    // ── Comissão (ciclo rolante) ──
    async getComissaoAcumulados(): Promise<ComissaoAcumulados> {
        return request<ComissaoAcumulados>('/api/Finance/comissao/acumulados');
    },

    async getCicloAtual(): Promise<CicloComissao> {
        return request<CicloComissao>('/api/Finance/comissao/ciclo-atual');
    },

    async getHistoricoCiclos(limit: number = 12): Promise<HistoricoCiclo[]> {
        return request<HistoricoCiclo[]>(
            `/api/Finance/comissao/historico?limit=${limit}`,
        );
    },

    async simularCiclo(ate: string): Promise<CicloComissao> {
        return request<CicloComissao>(
            `/api/Finance/comissao/simular?ate=${ate}`,
        );
    },

    async fecharCiclo(dataCorte: string): Promise<{ message: string; ciclo: any }> {
        return request<{ message: string; ciclo: any }>(
            '/api/Finance/comissao/fechar-ciclo',
            {
                method: 'POST',
                body: JSON.stringify({ dataCorte }),
            },
        );
    },



    async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
        return request<{ message: string; resetToken?: string }>(
            '/api/Auth/forgot-password',
            {
                method: 'POST',
                body: JSON.stringify({ email }),
            },
        );
    },

    async resetPassword(
        email: string,
        token: string,
        newPassword: string,
    ): Promise<{ message: string }> {
        return request<{ message: string }>('/api/Auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, token, newPassword }),
        });
    },


};