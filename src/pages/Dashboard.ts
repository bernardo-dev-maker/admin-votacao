// ============================================================
// PÁGINA: Dashboard (v4)
// ------------------------------------------------------------
// Sala de controle do admin. Consolida:
//   - KPIs do dia com delta vs ontem
//   - Votação ativa com ranking
//   - Atenção (operacional + técnico) — alertas CLICÁVEIS
//   - Top caixas do dia
//   - Resumo financeiro
//   - Atividade recente (timeline)
//   - Acessos rápidos
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { showToast } from '../components/Toast';
import { confirmarAcao } from '../components/confirmDialog';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';
import { navigate } from '../lib/router';
import { formatNumber, formatKz } from '../lib/format';
import { abrirModalAlterar } from './Limites';
import type {
    EventListItem,
    Gladiador,
    CaixaLimitItem,
    FinanceReport,
    HealthResponse,
    ActivityItem,
    DailySummary,
} from '../lib/type';

// ============================================================
// PÁGINA
// ============================================================

export async function DashboardPage(): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    const content = document.createElement('div');
    const layout = AdminLayout({ activeRoute: '/dashboard', content });
    app.appendChild(layout);

    await carregarDashboard(content);
}

// ============================================================
// CARREGAMENTO
// ============================================================

async function carregarDashboard(content: HTMLElement): Promise<void> {
    content.innerHTML = '';
    content.appendChild(LoadingState('A carregar dashboard...'));

    try {
        const [
            summary,
            report,
            eventosAtivos,
            limites,
            health,
            activity,
        ] = await Promise.all([
            api.getDailySummary().catch(() => null),
            api.getFinanceReport({ period: 'day' }).catch(() => null),
            api.getEventos('ACTIVE').catch(() => [] as EventListItem[]),
            api.getLimites().catch(() => [] as CaixaLimitItem[]),
            api.getHealth().catch(() => null),
            api.getActivityRecent(8).catch(() => [] as ActivityItem[]),
        ]);

        const eventoAtivo = eventosAtivos[0] ?? null;
        let gladiadores: Gladiador[] = [];

        if (eventoAtivo) {
            try {
                gladiadores = await api.getPlacarParcial(eventoAtivo.id);
            } catch {
                gladiadores = [];
            }
        }

        renderDashboard(content, {
            summary,
            report,
            eventoAtivo,
            gladiadores,
            limites,
            health,
            activity,
        });
    } catch (err) {
        content.innerHTML = '';
        content.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar dashboard',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => carregarDashboard(content),
            }),
        );
    }
}

// ============================================================
// RENDER PRINCIPAL
// ============================================================

interface DashboardData {
    summary: DailySummary | null;
    report: FinanceReport | null;
    eventoAtivo: EventListItem | null;
    gladiadores: Gladiador[];
    limites: CaixaLimitItem[];
    health: HealthResponse | null;
    activity: ActivityItem[];
}

function renderDashboard(content: HTMLElement, data: DashboardData): void {
    content.innerHTML = '';

    content.appendChild(criarHeader());
    content.appendChild(criarBlocoKpis(data.summary, data.report));

    // ── Linha 2: Votação Ativa (2/3) + Atenção (1/3) ──
    const row2 = document.createElement('div');
    row2.className = 'px-6 pb-4 grid grid-cols-1 lg:grid-cols-3 gap-4';

    const votacaoWrapper = document.createElement('div');
    votacaoWrapper.className = 'lg:col-span-2';
    votacaoWrapper.appendChild(
        data.eventoAtivo
            ? criarVotacaoAtiva(data.eventoAtivo, data.gladiadores, content)
            : criarSemEvento(),
    );
    row2.appendChild(votacaoWrapper);

    row2.appendChild(criarBlocoAtencao(data.limites, data.health, content));

    content.appendChild(row2);

    // ── Linha 3: Top Caixas (2/3) + Resumo Financeiro (1/3) ──
    const row3 = document.createElement('div');
    row3.className = 'px-6 pb-4 grid grid-cols-1 lg:grid-cols-3 gap-4';

    const topCaixasWrapper = document.createElement('div');
    topCaixasWrapper.className = 'lg:col-span-2';
    topCaixasWrapper.appendChild(criarTopCaixas(data.report));
    row3.appendChild(topCaixasWrapper);

    row3.appendChild(criarResumoFinanceiro(data.summary));

    content.appendChild(row3);

    content.appendChild(criarAtividadeRecente(data.activity));
    content.appendChild(criarBlocoAcessos());
}

// ============================================================
// HEADER
// ============================================================

function criarHeader(): HTMLElement {
    const header = document.createElement('div');
    header.className =
        'p-6 pb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4';

    const user = session.getUser();
    const nome = user?.name?.split(' ')[0] ?? 'Admin';
    const hora = new Date().getHours();

    let saudacao = 'Boa noite';
    if (hora >= 5 && hora < 12) saudacao = 'Bom dia';
    else if (hora >= 12 && hora < 18) saudacao = 'Boa tarde';

    const agora = new Date();
    const dataFmt = agora.toLocaleDateString('pt-BR');
    const horaFmt = agora.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    });

    header.innerHTML = `
    <div>
      <h1 class="text-2xl font-bold text-arena-100">
        ${saudacao}, ${nome}. 👋
      </h1>
      <p class="text-sm text-arena-300 mt-1">Sala de controle</p>
    </div>
    <div class="flex items-center gap-2 text-xs text-arena-300 font-medium">
      <span>📅</span>
      <span>${dataFmt}</span>
      <span class="text-arena-500">·</span>
      <span>${horaFmt}</span>
    </div>
  `;

    return header;
}

// ============================================================
// KPIs DO DIA
// ============================================================

function criarBlocoKpis(
    summary: DailySummary | null,
    report: FinanceReport | null,
): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-4';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3';

    const receita = summary?.totalRevenue ?? 0;
    const tokens = summary?.totalTokensIssued ?? 0;
    const votos = summary?.totalVotesIssued ?? 0;
    const caixas = report?.totais.caixasAtivos ?? 0;

    const deltaReceita = summary?.comparison?.revenueDeltaPct ?? 0;
    const deltaTokens = summary?.comparison?.tokensDeltaPct ?? 0;
    const deltaVotos = summary?.comparison?.votesDeltaPct ?? 0;

    const kpis = [
        {
            icon: '💰',
            label: 'Receita hoje',
            value: formatKz(receita),
            delta: deltaReceita,
            color: 'text-trofeu-500',
        },
        {
            icon: '🎟️',
            label: 'Tokens emitidos',
            value: formatNumber(tokens),
            delta: deltaTokens,
            color: 'text-arena-100',
        },
        {
            icon: '🗳️',
            label: 'Votos vendidos',
            value: formatNumber(votos),
            delta: deltaVotos,
            color: 'text-arena-100',
        },
        {
            icon: '👥',
            label: 'Caixas ativos',
            value: formatNumber(caixas),
            delta: null,
            color: caixas > 0 ? 'text-sucesso-500' : 'text-arena-400',
        },
    ];

    kpis.forEach((k) => {
        const card = document.createElement('div');
        card.className =
            'p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-1.5 transition hover:border-arena-700';
        card.innerHTML = `
      <span class="text-xl">${k.icon}</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">${k.label}</span>
      <span class="text-2xl font-black ${k.color} truncate">${k.value}</span>
      ${renderDelta(k.delta)}
    `;
        grid.appendChild(card);
    });

    wrapper.appendChild(grid);
    return wrapper;
}

function renderDelta(delta: number | null): string {
    if (delta === null || delta === 0) return '';
    const seta = delta > 0 ? '↑' : '↓';
    const cor = delta > 0 ? 'text-sucesso-500' : 'text-erro-500';
    const abs = Math.abs(delta).toFixed(1).replace('.', ',');
    return `<span class="text-xs font-semibold ${cor}">${seta} ${abs}% <span class="text-arena-300">vs ontem</span></span>`;
}

// ============================================================
// VOTAÇÃO ATIVA
// ============================================================

function criarVotacaoAtiva(
    evento: EventListItem,
    gladiadores: Gladiador[],
    content: HTMLElement,
): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-4 h-full';

    const header = document.createElement('div');
    header.className = 'flex items-start justify-between gap-3';
    header.innerHTML = `
    <div class="flex flex-col gap-1 min-w-0">
      <span class="text-[10px] font-bold text-sucesso-500 uppercase tracking-wider flex items-center gap-1.5">
        <span class="w-1.5 h-1.5 rounded-full bg-sucesso-500 animate-pulse"></span>
        Votação ativa
      </span>
      <h2 class="text-lg font-black text-arena-100 truncate">${evento.name}</h2>
      ${evento.description
            ? `<p class="text-xs text-arena-300 truncate">${evento.description}</p>`
            : ''
        }
    </div>
  `;
    card.appendChild(header);

    const totalVotos = gladiadores.reduce(
        (acc, g) => acc + (g.totalVotes ?? 0),
        0,
    );
    const eleitoresUnicos = evento.totalVoters ?? 0;

    const metricas = document.createElement('div');
    metricas.className =
        'flex flex-wrap gap-3 py-2 border-y border-arena-800 text-xs';
    metricas.innerHTML = `
    <span class="text-arena-300">🗳️ <span class="text-arena-100 font-bold">${totalVotos.toLocaleString('pt-BR')}</span> votos</span>
    <span class="text-arena-300">👥 <span class="text-arena-100 font-bold">${eleitoresUnicos.toLocaleString('pt-BR')}</span> eleitores</span>
    <span class="text-arena-300">🎟️ <span class="text-arena-100 font-bold">${gladiadores.length}</span> gladiadores</span>
  `;
    card.appendChild(metricas);

    if (gladiadores.length > 0) {
        const ordenados = [...gladiadores].sort(
            (a, b) => (b.totalVotes ?? 0) - (a.totalVotes ?? 0),
        );
        const maiorVotos = ordenados[0]?.totalVotes ?? 0;

        const lista = document.createElement('div');
        lista.className = 'flex flex-col gap-2';

        ordenados.slice(0, 5).forEach((g, idx) => {
            const votos = g.totalVotes ?? 0;
            const pct =
                totalVotos > 0 ? Math.round((votos / totalVotos) * 100) : 0;
            const isLeader = maiorVotos > 0 && votos === maiorVotos;

            const medalha =
                idx === 0 ? '🏆' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '·';
            const nomeCor = isLeader ? 'text-trofeu-500' : 'text-arena-100';
            const barraCor = isLeader ? 'bg-trofeu-500' : 'bg-sangue-500';

            const linha = document.createElement('div');
            linha.className = 'flex flex-col gap-1';
            linha.innerHTML = `
        <div class="flex items-center gap-2 text-xs">
          <span class="text-sm w-5 text-center">${medalha}</span>
          <span class="font-bold ${nomeCor} truncate flex-1">${g.stageName}</span>
          <span class="text-arena-300 tabular-nums">${votos.toLocaleString('pt-BR')}</span>
          <span class="font-bold ${nomeCor} tabular-nums w-9 text-right">${pct}%</span>
        </div>
        <div class="ml-7 h-1.5 rounded-full bg-arena-800 overflow-hidden">
          <div class="h-full rounded-full ${barraCor} transition-all duration-700" style="width: ${pct}%"></div>
        </div>
      `;
            lista.appendChild(linha);
        });

        card.appendChild(lista);
    } else {
        const vazio = document.createElement('p');
        vazio.className = 'text-xs text-arena-300 italic py-3 text-center';
        vazio.textContent = 'Nenhum gladiador cadastrado ainda.';
        card.appendChild(vazio);
    }

    const footer = document.createElement('div');
    footer.className =
        'flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-arena-800 mt-auto';

    const btnEncerrar = document.createElement('button');
    btnEncerrar.type = 'button';
    btnEncerrar.className =
        'px-4 py-2 rounded-lg bg-erro-500/10 hover:bg-erro-500/20 text-erro-500 border border-erro-500/30 text-xs font-bold transition active:scale-[0.98]';
    btnEncerrar.textContent = 'Encerrar votação';
    btnEncerrar.addEventListener('click', () =>
        confirmarEncerrar(evento, content),
    );
    footer.appendChild(btnEncerrar);

    const btnDetalhes = document.createElement('button');
    btnDetalhes.type = 'button';
    btnDetalhes.className =
        'px-4 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-bold transition active:scale-[0.98]';
    btnDetalhes.textContent = 'Ver detalhes →';
    btnDetalhes.addEventListener('click', () => navigate(`/eventos/${evento.id}`));
    footer.appendChild(btnDetalhes);

    card.appendChild(footer);
    return card;
}

// ============================================================
// SEM EVENTO
// ============================================================

function criarSemEvento(): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-8 rounded-2xl bg-arena-900 border border-dashed border-arena-700 flex flex-col items-center text-center justify-center gap-3 h-full min-h-[280px]';

    card.innerHTML = `
    <div class="text-4xl">🎯</div>
    <h3 class="text-base font-bold text-arena-100">Nenhuma votação ativa</h3>
    <p class="text-xs text-arena-300 max-w-md">
      Quando você ativar um evento, ele aparece aqui com o ranking em tempo real.
    </p>
  `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
        'mt-2 px-5 py-2.5 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-bold transition active:scale-[0.98]';
    btn.textContent = '+ Criar novo evento';
    btn.addEventListener('click', () => navigate('/eventos'));
    card.appendChild(btn);

    return card;
}

// ============================================================
// ATENÇÃO (operacional + técnico) — alertas CLICÁVEIS
// ============================================================

function criarBlocoAtencao(
    limites: CaixaLimitItem[],
    health: HealthResponse | null,
    content: HTMLElement,
): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3 h-full';

    const esgotados = limites.filter(
        (c) => c.limiteHoje > 0 && c.emitidosHoje >= c.limiteHoje,
    );
    const semLimite = limites.filter((c) => c.limiteHoje === 0);

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between';
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Atenção</span>
    ${esgotados.length > 0
            ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-erro-500/15 text-erro-500 border border-erro-500/30">${esgotados.length}</span>`
            : ''
        }
  `;
    card.appendChild(header);

    const opLabel = document.createElement('p');
    opLabel.className =
        'text-[10px] text-arena-300 uppercase tracking-wider font-bold';
    opLabel.textContent = 'Operacional';
    card.appendChild(opLabel);

    if (esgotados.length === 0 && semLimite.length === 0) {
        const ok = document.createElement('div');
        ok.className = 'flex items-center gap-2 text-xs text-arena-300';
        ok.innerHTML = `<span class="text-sucesso-500">✓</span> Nenhum alerta operacional`;
        card.appendChild(ok);
    } else {
        const lista = document.createElement('div');
        lista.className = 'flex flex-col gap-2';

        // ── Alertas de ESGOTADOS — clicáveis ──
        esgotados.slice(0, 3).forEach((c) => {
            const linha = document.createElement('button');
            linha.type = 'button';
            linha.className =
                'w-full flex items-start gap-2 p-2 rounded-lg bg-erro-500/5 hover:bg-erro-500/10 border border-erro-500/20 hover:border-erro-500/50 text-xs text-left transition cursor-pointer active:scale-[0.98] group';
            linha.innerHTML = `
        <span class="leading-none">⚠️</span>
        <div class="flex flex-col gap-0.5 min-w-0 flex-1">
          <span class="font-semibold text-arena-100 truncate">${c.name}</span>
          <span class="text-erro-500">Limite esgotado · clique para aumentar</span>
        </div>
        <span class="text-arena-500 group-hover:text-erro-500 text-xs self-center transition">→</span>
      `;
            linha.addEventListener('click', () => {
                abrirModalAlterar(c, () => carregarDashboard(content));
            });
            lista.appendChild(linha);
        });

        // ── Alertas de SEM LIMITE — clicáveis ──
        semLimite.slice(0, 2).forEach((c) => {
            const linha = document.createElement('button');
            linha.type = 'button';
            linha.className =
                'w-full flex items-start gap-2 p-2 rounded-lg bg-trofeu-500/5 hover:bg-trofeu-500/10 border border-trofeu-500/20 hover:border-trofeu-500/50 text-xs text-left transition cursor-pointer active:scale-[0.98] group';
            linha.innerHTML = `
        <span class="leading-none">💡</span>
        <div class="flex flex-col gap-0.5 min-w-0 flex-1">
          <span class="font-semibold text-arena-100 truncate">${c.name}</span>
          <span class="text-trofeu-500">Sem limite · clique para definir</span>
        </div>
        <span class="text-arena-500 group-hover:text-trofeu-500 text-xs self-center transition">→</span>
      `;
            linha.addEventListener('click', () => {
                abrirModalAlterar(c, () => carregarDashboard(content));
            });
            lista.appendChild(linha);
        });

        card.appendChild(lista);
    }

    const techLabel = document.createElement('p');
    techLabel.className =
        'text-[10px] text-arena-300 uppercase tracking-wider font-bold pt-2 border-t border-arena-800';
    techLabel.textContent = 'Sistema';
    card.appendChild(techLabel);

    const techLista = document.createElement('div');
    techLista.className = 'flex flex-col gap-1.5 text-xs';

    const apiOk = health?.checks.api.ok ?? false;
    const dbOk = health?.checks.database.ok ?? false;
    const dbLatency = health?.checks.database.latencyMs ?? 0;

    techLista.appendChild(
        criarLinhaTecnica('API', apiOk, apiOk ? 'Online' : 'Offline'),
    );
    techLista.appendChild(
        criarLinhaTecnica(
            'Banco',
            dbOk,
            dbOk ? `${dbLatency}ms` : 'Erro',
        ),
    );
    card.appendChild(techLista);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
        'w-full py-2 mt-auto rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
    btn.textContent = 'Gerenciar limites →';
    btn.addEventListener('click', () => navigate('/limites'));
    card.appendChild(btn);

    return card;
}

function criarLinhaTecnica(
    label: string,
    ok: boolean,
    detalhe: string,
): HTMLElement {
    const linha = document.createElement('div');
    linha.className = 'flex items-center justify-between';
    linha.innerHTML = `
    <span class="text-arena-300">${label}</span>
    <span class="flex items-center gap-1.5">
      <span class="text-arena-300">${detalhe}</span>
      <span class="w-2 h-2 rounded-full ${ok ? 'bg-sucesso-500' : 'bg-erro-500'}"></span>
    </span>
  `;
    return linha;
}

// ============================================================
// TOP CAIXAS DO DIA
// ============================================================

function criarTopCaixas(report: FinanceReport | null): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3 h-full';

    const header = document.createElement('div');
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Top caixas do dia</span>
  `;
    card.appendChild(header);

    const porCaixa = (report?.porCaixa ?? []).slice(0, 5);

    if (porCaixa.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'text-xs text-arena-300 italic py-4 text-center';
        vazio.textContent = 'Nenhuma venda registrada hoje.';
        card.appendChild(vazio);
        return card;
    }

    const maiorVenda = porCaixa[0].vendasKz;

    const lista = document.createElement('div');
    lista.className = 'flex flex-col gap-2.5';

    porCaixa.forEach((c, idx) => {
        const pct = maiorVenda > 0 ? (c.vendasKz / maiorVenda) * 100 : 0;
        const medalha = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '·';
        const barraCor = idx === 0 ? 'bg-trofeu-500' : 'bg-sangue-500';

        const linha = document.createElement('div');
        linha.className = 'flex flex-col gap-1';
        linha.innerHTML = `
      <div class="flex items-center gap-2 text-xs">
        <span class="text-sm w-5 text-center">${medalha}</span>
        <span class="font-semibold text-arena-100 truncate flex-1">${c.name}</span>
        <span class="text-arena-300 tabular-nums">${c.tokens} tk</span>
        <span class="font-bold text-arena-100 tabular-nums">${formatKz(c.vendasKz)}</span>
      </div>
      <div class="ml-7 h-1.5 rounded-full bg-arena-800 overflow-hidden">
        <div class="h-full rounded-full ${barraCor} transition-all duration-700" style="width: ${pct}%"></div>
      </div>
    `;
        lista.appendChild(linha);
    });

    card.appendChild(lista);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
        'w-full py-2 mt-auto rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
    btn.textContent = 'Ver financeiro →';
    btn.addEventListener('click', () => navigate('/financeiro'));
    card.appendChild(btn);

    return card;
}

// ============================================================
// RESUMO FINANCEIRO
// ============================================================

function criarResumoFinanceiro(summary: DailySummary | null): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3 h-full';

    const header = document.createElement('div');
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Resumo financeiro</span>
  `;
    card.appendChild(header);

    const hoje = summary?.totalRevenue ?? 0;
    const ontem = summary?.comparison?.totalRevenue ?? 0;
    const delta = summary?.comparison?.revenueDeltaPct ?? 0;

    const bloco = document.createElement('div');
    bloco.className = 'flex flex-col gap-2';
    bloco.innerHTML = `
    <div class="flex items-baseline justify-between">
      <span class="text-xs text-arena-300">Hoje</span>
      <span class="text-lg font-black text-trofeu-500 tabular-nums">${formatKz(hoje)}</span>
    </div>
    <div class="flex items-baseline justify-between">
      <span class="text-xs text-arena-300">Ontem</span>
      <span class="text-sm font-semibold text-arena-100 tabular-nums">${formatKz(ontem)}</span>
    </div>
    ${delta !== 0
            ? `
      <div class="flex items-center gap-1.5 pt-2 border-t border-arena-800">
        <span class="text-lg ${delta > 0 ? 'text-sucesso-500' : 'text-erro-500'}">
          ${delta > 0 ? '↑' : '↓'}
        </span>
        <span class="text-xl font-black ${delta > 0 ? 'text-sucesso-500' : 'text-erro-500'}">
          ${Math.abs(delta).toFixed(1).replace('.', ',')}%
        </span>
        <span class="text-xs text-arena-300">vs ontem</span>
      </div>
    `
            : ''
        }
  `;
    card.appendChild(bloco);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
        'w-full py-2 mt-auto rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
    btn.textContent = 'Ver financeiro →';
    btn.addEventListener('click', () => navigate('/financeiro'));
    card.appendChild(btn);

    return card;
}

// ============================================================
// ATIVIDADE RECENTE (timeline)
// ============================================================

function criarAtividadeRecente(activity: ActivityItem[]): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-4';

    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3';

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between';
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Atividade recente</span>
    <button id="btn-ver-auditoria" type="button" class="text-[10px] font-bold text-sangue-500 hover:text-sangue-400 uppercase tracking-wider transition">
      Ver auditoria →
    </button>
  `;
    card.appendChild(header);

    if (activity.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'text-xs text-arena-300 italic py-4 text-center';
        vazio.textContent = 'Nenhuma atividade nas últimas 24 horas.';
        card.appendChild(vazio);
    } else {
        const lista = document.createElement('div');
        lista.className = 'flex flex-col gap-1.5';

        activity.forEach((item) => {
            const linha = document.createElement('div');
            linha.className =
                'flex items-center gap-3 py-2 border-b border-arena-800/50 last:border-0';
            linha.innerHTML = `
        <span class="text-base w-6 text-center flex-shrink-0">${item.icon}</span>
        <span class="text-xs text-arena-100 flex-1 truncate">${item.description}</span>
        ${item.amountLabel
                    ? `<span class="text-xs font-bold text-trofeu-500 tabular-nums flex-shrink-0">${item.amountLabel}</span>`
                    : ''
                }
        <span class="text-[10px] text-arena-300 tabular-nums flex-shrink-0 w-16 text-right">${tempoRelativo(item.createdAt)}</span>
      `;
            lista.appendChild(linha);
        });

        card.appendChild(lista);
    }

    requestAnimationFrame(() => {
        card.querySelector('#btn-ver-auditoria')?.addEventListener('click', () => {
            navigate('/auditoria');
        });
    });

    wrapper.appendChild(card);
    return wrapper;
}

function tempoRelativo(iso: string): string {
    const agora = Date.now();
    const data = new Date(iso).getTime();
    const diff = Math.floor((agora - data) / 1000);

    if (diff < 60) return 'agora';
    if (diff < 3600) return `${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
}

// ============================================================
// ACESSOS RÁPIDOS
// ============================================================

function criarBlocoAcessos(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-6';

    const label = document.createElement('p');
    label.className =
        'text-xs font-bold text-arena-300 uppercase tracking-wider mb-3';
    label.textContent = 'Acessos rápidos';
    wrapper.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3';

    const acoes: {
        icon: string;
        label: string;
        desc: string;
        route: string;
        cor: string;
    }[] = [
            {
                icon: '➕',
                label: 'Novo Evento',
                desc: 'Criar votação',
                route: '/eventos',
                cor: 'hover:border-sangue-500/50 hover:bg-sangue-500/5',
            },
            {
                icon: '🎯',
                label: 'Limites',
                desc: 'Gerir caixas',
                route: '/limites',
                cor: 'hover:border-trofeu-500/50 hover:bg-trofeu-500/5',
            },
            {
                icon: '🔍',
                label: 'Auditoria',
                desc: 'Buscar tokens',
                route: '/auditoria',
                cor: 'hover:border-arena-500/50',
            },
            {
                icon: '💰',
                label: 'Financeiro',
                desc: 'Ver relatórios',
                route: '/financeiro',
                cor: 'hover:border-sucesso-500/50 hover:bg-sucesso-500/5',
            },
        ];

    acoes.forEach((a) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `group p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-2 text-left transition active:scale-[0.98] ${a.cor}`;
        btn.innerHTML = `
      <span class="text-2xl">${a.icon}</span>
      <div class="flex flex-col gap-0.5 min-w-0">
        <span class="text-sm font-bold text-arena-100 truncate">${a.label}</span>
        <span class="text-xs text-arena-300 truncate">${a.desc}</span>
      </div>
      <span class="text-arena-500 group-hover:text-arena-100 group-hover:translate-x-0.5 transition-transform mt-1">→</span>
    `;
        btn.addEventListener('click', () => navigate(a.route));
        grid.appendChild(btn);
    });

    wrapper.appendChild(grid);
    return wrapper;
}

// ============================================================
// AÇÃO: ENCERRAR VOTAÇÃO
// ============================================================

function confirmarEncerrar(
    evento: EventListItem,
    content: HTMLElement,
): void {
    confirmarAcao({
        titulo: 'Encerrar votação',
        mensagem: `Deseja encerrar "${evento.name}"? O sistema irá calcular o vencedor automaticamente. Não pode ser desfeito.`,
        confirmarLabel: 'Encerrar',
        variante: 'danger',
        onConfirmar: async () => {
            await api.atualizarStatusEvento(evento.id, 'FINISHED');
        },
        onSucesso: () => {
            showToast({ message: 'Votação encerrada!', type: 'success' });
            carregarDashboard(content);
        },
    });
}