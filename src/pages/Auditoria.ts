// ============================================================
// PÁGINA: Auditoria
// ------------------------------------------------------------
// Duas abas:
//   🎟️ Tokens      → histórico de tokens (busca + filtros + KPIs)
//   🏆 Gladiadores → ranking por evento + ficha impressa A4
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { showToast } from '../components/Toast';
import { api, ApiError } from '../lib/api';
import { formatKz, formatDateTime } from '../lib/format';
import type { TokenAuditItem, EventListItem, Gladiador } from '../lib/type';
import { jsPDF } from 'jspdf';
// ============================================================
// ESTADO DO MÓDULO
// ============================================================

type AbaAtiva = 'tokens' | 'gladiadores';
type PeriodoFiltro = 'TODOS' | 'HOJE' | '7DIAS' | '30DIAS';

let abaAtiva: AbaAtiva = 'tokens';

// ── Estado da aba Tokens ──
let termoAtual = '';
let statusFiltro = 'TODOS';
let periodoFiltro: PeriodoFiltro = 'TODOS';
let resultados: TokenAuditItem[] = [];
let colunaOrdenacao: keyof TokenAuditItem = 'createdAt';
let direcaoOrdenacao: 'asc' | 'desc' = 'desc';

// ── Estado da aba Gladiadores ──
let eventosCache: EventListItem[] = [];
let eventoSelecionadoId = '';
let gladiadoresCache: Gladiador[] = [];

// ── Refs ──
let contentRef: HTMLElement | null = null;
let tabContentRef: HTMLElement | null = null;
let kpisRef: HTMLElement | null = null;
let resultsRef: HTMLElement | null = null;
let debounceTimer: number | null = null;

const STATUS_OPCOES = [
    { label: 'Todos', valor: 'TODOS' },
    { label: 'Usado', valor: 'USED' },
    { label: 'Disponível', valor: 'AVAILABLE' },
    { label: 'Expirado', valor: 'EXPIRED' },
];

const PERIODO_OPCOES: { label: string; valor: PeriodoFiltro }[] = [
    { label: 'Tudo', valor: 'TODOS' },
    { label: 'Hoje', valor: 'HOJE' },
    { label: '7 dias', valor: '7DIAS' },
    { label: '30 dias', valor: '30DIAS' },
];

// ============================================================
// PÁGINA
// ============================================================

export async function AuditoriaPage(): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    // Reset
    abaAtiva = 'tokens';
    termoAtual = '';
    statusFiltro = 'TODOS';
    periodoFiltro = 'TODOS';
    resultados = [];
    colunaOrdenacao = 'createdAt';
    direcaoOrdenacao = 'desc';
    eventosCache = [];
    eventoSelecionadoId = '';
    gladiadoresCache = [];
    contentRef = null;
    tabContentRef = null;
    kpisRef = null;
    resultsRef = null;

    const content = document.createElement('div');
    const layout = AdminLayout({ activeRoute: '/auditoria', content });
    app.appendChild(layout);

    montarEstrutura(content);
    await trocarAba('tokens');
}

// ============================================================
// MONTAGEM BASE
// ============================================================

function montarEstrutura(content: HTMLElement): void {
    content.innerHTML = '';
    contentRef = content;

    const header = document.createElement('div');
    header.className = 'p-6 pb-3';
    header.innerHTML = `
    <h1 class="text-2xl font-bold text-arena-100">Auditoria</h1>
    <p class="text-sm text-arena-400 mt-1">Histórico e rastreabilidade do sistema</p>
  `;
    content.appendChild(header);

    content.appendChild(criarTabs());

    tabContentRef = document.createElement('div');
    content.appendChild(tabContentRef);
}

function criarTabs(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-0 flex gap-1 border-b border-arena-800';

    const tabs: { valor: AbaAtiva; label: string; icon: string }[] = [
        { valor: 'tokens', label: 'Tokens', icon: '🎟️' },
        { valor: 'gladiadores', label: 'Gladiadores', icon: '🏆' },
    ];

    tabs.forEach((t) => {
        const ativo = abaAtiva === t.valor;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'px-4 py-2.5 text-sm font-bold transition flex items-center gap-2 border-b-2 -mb-px',
            ativo
                ? 'text-arena-100 border-sangue-500'
                : 'text-arena-300 hover:text-arena-100 border-transparent hover:border-arena-700',
        ].join(' ');
        btn.innerHTML = `<span>${t.icon}</span><span>${t.label}</span>`;
        btn.addEventListener('click', () => {
            if (t.valor === abaAtiva) return;
            trocarAba(t.valor);
        });
        wrapper.appendChild(btn);
    });

    return wrapper;
}

async function trocarAba(aba: AbaAtiva): Promise<void> {
    abaAtiva = aba;
    if (!contentRef) return;

    // Atualiza apenas os tabs (preserva header)
    const tabsWrapper = contentRef.querySelector('.px-6.pb-0') as HTMLElement | null;
    if (tabsWrapper) {
        tabsWrapper.replaceWith(criarTabs());
    }

    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';

    if (aba === 'tokens') {
        montarAbaTokens();
        atualizarKpis();
        renderEmptyInicial();
    } else {
        await montarAbaGladiadores();
    }
}

// ============================================================
// ABA: TOKENS
// ============================================================

function montarAbaTokens(): void {
    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';

    // Barra de ações
    const acoesBar = document.createElement('div');
    acoesBar.className = 'px-6 pt-4 pb-2 flex items-center justify-end gap-2';

    const btnAtualizar = document.createElement('button');
    btnAtualizar.type = 'button';
    btnAtualizar.className =
        'px-3 py-2 rounded-lg bg-arena-900 hover:bg-arena-800 text-arena-300 hover:text-arena-100 border border-arena-800 text-xs font-semibold transition active:scale-[0.98] flex items-center gap-1.5';
    btnAtualizar.innerHTML = '<span>🔄</span><span>Atualizar</span>';
    btnAtualizar.addEventListener('click', () => {
        if (!termoAtual || termoAtual.length < 2) {
            showToast({ message: 'Digite algo pra buscar primeiro.', type: 'info' });
            return;
        }
        executarBusca();
    });
    acoesBar.appendChild(btnAtualizar);

    const btnExportar = document.createElement('button');
    btnExportar.type = 'button';
    btnExportar.className =
        'px-3 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-bold transition active:scale-[0.98] flex items-center gap-1.5';
    btnExportar.innerHTML = '<span>📥</span><span>Exportar CSV</span>';
    btnExportar.addEventListener('click', () => exportarCSV());
    acoesBar.appendChild(btnExportar);

    tabContentRef.appendChild(acoesBar);

    kpisRef = document.createElement('div');
    kpisRef.className = 'px-6 pb-4';
    tabContentRef.appendChild(kpisRef);

    tabContentRef.appendChild(criarBarraBusca());
    tabContentRef.appendChild(criarPills());

    resultsRef = document.createElement('div');
    resultsRef.className = 'px-6 pb-6';
    tabContentRef.appendChild(resultsRef);
}

function criarBarraBusca(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-3';

    const box = document.createElement('div');
    box.className = 'relative w-full sm:max-w-xl';

    const icone = document.createElement('span');
    icone.className =
        'absolute left-3 top-1/2 -translate-y-1/2 text-arena-400 pointer-events-none';
    icone.textContent = '🔍';

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Buscar por token, email ou gladiador...';
    input.value = termoAtual;
    input.className =
        'w-full pl-10 pr-10 py-3 rounded-xl bg-arena-900 border border-arena-800 text-arena-100 text-sm placeholder:text-arena-400 focus:outline-none focus:border-sangue-500 focus:ring-2 focus:ring-sangue-500/30 transition';

    const btnLimpar = document.createElement('button');
    btnLimpar.type = 'button';
    btnLimpar.className =
        'absolute right-3 top-1/2 -translate-y-1/2 text-arena-400 hover:text-arena-100 transition w-5 h-5 flex items-center justify-center rounded-full hover:bg-arena-800 text-xs';
    btnLimpar.textContent = '✕';
    btnLimpar.style.display = termoAtual ? 'flex' : 'none';

    input.addEventListener('input', () => {
        const valor = input.value;
        btnLimpar.style.display = valor ? 'flex' : 'none';

        if (debounceTimer !== null) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
            termoAtual = valor.trim();
            if (termoAtual.length >= 2) {
                executarBusca();
            } else if (termoAtual.length === 0) {
                resultados = [];
                atualizarKpis();
                renderEmptyInicial();
            } else {
                renderDicaMinimo();
            }
        }, 300);
    });

    btnLimpar.addEventListener('click', () => {
        termoAtual = '';
        input.value = '';
        btnLimpar.style.display = 'none';
        resultados = [];
        atualizarKpis();
        renderEmptyInicial();
        input.focus();
    });

    box.appendChild(icone);
    box.appendChild(input);
    box.appendChild(btnLimpar);
    wrapper.appendChild(box);

    return wrapper;
}

function criarPills(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pb-4 flex flex-col gap-2';

    // ── Linha 1: Status ──
    const linhaStatus = document.createElement('div');
    linhaStatus.className = 'flex flex-wrap gap-2';

    STATUS_OPCOES.forEach((op) => {
        const ativo = op.valor === statusFiltro;
        const contador = contarPorStatus(op.valor);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'px-4 py-2 rounded-lg text-xs font-semibold transition active:scale-[0.98] flex items-center gap-1.5',
            ativo
                ? 'bg-sangue-500 text-white'
                : 'bg-arena-900 text-arena-300 hover:bg-arena-800 hover:text-arena-100 border border-arena-800',
        ].join(' ');
        btn.innerHTML = `<span>${op.label}</span><span class="opacity-70">(${contador})</span>`;
        btn.addEventListener('click', () => {
            if (op.valor === statusFiltro) return;
            statusFiltro = op.valor;
            if (tabContentRef) {
                montarAbaTokensComEstado();
            }
        });
        linhaStatus.appendChild(btn);
    });
    wrapper.appendChild(linhaStatus);

    // ── Linha 2: Período ──
    const linhaPeriodo = document.createElement('div');
    linhaPeriodo.className = 'flex flex-wrap gap-2 items-center';

    const labelPeriodo = document.createElement('span');
    labelPeriodo.className =
        'text-[10px] text-arena-300 uppercase tracking-wider font-bold mr-1';
    labelPeriodo.textContent = 'Período:';
    linhaPeriodo.appendChild(labelPeriodo);

    PERIODO_OPCOES.forEach((op) => {
        const ativo = op.valor === periodoFiltro;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'px-3 py-1.5 rounded-lg text-[11px] font-semibold transition active:scale-[0.98]',
            ativo
                ? 'bg-arena-800 text-arena-100 border border-arena-700'
                : 'bg-arena-900 text-arena-300 hover:bg-arena-800 hover:text-arena-100 border border-arena-800',
        ].join(' ');
        btn.textContent = op.label;
        btn.addEventListener('click', () => {
            if (op.valor === periodoFiltro) return;
            periodoFiltro = op.valor;
            if (tabContentRef) {
                montarAbaTokensComEstado();
            }
        });
        linhaPeriodo.appendChild(btn);
    });
    wrapper.appendChild(linhaPeriodo);

    return wrapper;
}

function montarAbaTokensComEstado(): void {
    montarAbaTokens();
    atualizarKpis();

    if (resultados.length > 0) {
        renderTabela();
    } else if (termoAtual.length === 0) {
        renderEmptyInicial();
    } else {
        renderSemResultado();
    }
}

function contarPorStatus(status: string): number {
    if (status === 'TODOS') return resultados.length;
    return resultados.filter((r) => r.status === status).length;
}

// ============================================================
// EXECUTAR BUSCA
// ============================================================

async function executarBusca(): Promise<void> {
    if (!resultsRef) return;

    resultsRef.innerHTML = '';
    resultsRef.appendChild(LoadingState('A buscar tokens...'));

    try {
        const data = await api.buscarTokens(termoAtual);
        resultados = data;
        atualizarKpis();
        renderTabela();
    } catch (err) {
        resultsRef.innerHTML = '';
        resultsRef.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro na busca',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => executarBusca(),
            }),
        );
    }
}

// ============================================================
// APLICAR FILTROS
// ============================================================

function aplicarFiltros(): TokenAuditItem[] {
    let filtrados = resultados;

    if (statusFiltro !== 'TODOS') {
        filtrados = filtrados.filter((r) => r.status === statusFiltro);
    }

    if (periodoFiltro !== 'TODOS') {
        const agora = Date.now();
        const ms = {
            HOJE: 24 * 60 * 60 * 1000,
            '7DIAS': 7 * 24 * 60 * 60 * 1000,
            '30DIAS': 30 * 24 * 60 * 60 * 1000,
        }[periodoFiltro];

        filtrados = filtrados.filter((r) => {
            const dataItem = new Date(r.createdAt).getTime();
            return agora - dataItem <= ms;
        });
    }

    return filtrados;
}

// ============================================================
// RENDER: TABELA DE TOKENS
// ============================================================

function renderTabela(): void {
    if (!resultsRef) return;
    resultsRef.innerHTML = '';

    const filtrados = aplicarFiltros();

    const contador = document.createElement('p');
    contador.className = 'text-xs text-arena-300 mb-3';
    contador.textContent = `${filtrados.length} resultado${filtrados.length === 1 ? '' : 's'}${statusFiltro !== 'TODOS' ? ` · filtro: ${labelStatus(statusFiltro)}` : ''
        }`;
    resultsRef.appendChild(contador);

    if (filtrados.length === 0) {
        resultsRef.appendChild(
            EmptyState({
                icon: '🔍',
                title: 'Nenhum resultado com esses filtros',
                description: 'Tente ajustar o status ou período.',
            }),
        );
        return;
    }

    const ordenados = [...filtrados].sort((a, b) => {
        const va = a[colunaOrdenacao];
        const vb = b[colunaOrdenacao];
        const cmp = compararValores(va, vb);
        return direcaoOrdenacao === 'asc' ? cmp : -cmp;
    });

    const wrapper = document.createElement('div');
    wrapper.className =
        'rounded-2xl bg-arena-900 border border-arena-800 overflow-hidden';

    const tabela = document.createElement('table');
    tabela.className = 'w-full text-sm';

    const thead = document.createElement('thead');
    thead.className = 'bg-arena-800/50 border-b border-arena-800';
    const trHead = document.createElement('tr');

    const colunas: { key: keyof TokenAuditItem; label: string; align?: string }[] = [
        { key: 'token', label: 'Token' },
        { key: 'status', label: 'Status' },
        { key: 'quantity', label: 'Qtd', align: 'text-right' },
        { key: 'totalPrice', label: 'Valor', align: 'text-right' },
        { key: 'createdByName', label: 'Vendido por' },
        { key: 'createdAt', label: 'Criado em' },
    ];

    colunas.forEach((col) => {
        const th = document.createElement('th');
        const isOrdenada = colunaOrdenacao === col.key;
        th.className = [
            'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider cursor-pointer select-none transition',
            isOrdenada ? 'text-arena-100' : 'text-arena-300 hover:text-arena-100',
            col.align ?? '',
        ].join(' ');
        th.innerHTML = `
      <span class="inline-flex items-center gap-1">
        ${col.label}
        ${isOrdenada
                ? `<span class="text-sangue-500">${direcaoOrdenacao === 'asc' ? '▲' : '▼'}</span>`
                : ''
            }
      </span>
    `;
        th.addEventListener('click', () => {
            if (colunaOrdenacao === col.key) {
                direcaoOrdenacao = direcaoOrdenacao === 'asc' ? 'desc' : 'asc';
            } else {
                colunaOrdenacao = col.key;
                direcaoOrdenacao = 'desc';
            }
            renderTabela();
        });
        trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    tabela.appendChild(thead);

    const tbody = document.createElement('tbody');

    ordenados.forEach((item) => {
        const tr = document.createElement('tr');
        tr.className =
            'border-b border-arena-800/50 last:border-0 hover:bg-arena-800/30 transition';

        const tdToken = document.createElement('td');
        tdToken.className = 'px-4 py-3';
        if (item.token) {
            tdToken.innerHTML = `
        <span class="inline-flex items-center gap-1.5 group">
          <span class="font-mono text-xs text-arena-100">${item.token}</span>
          <button
            type="button"
            data-copiar="${item.token}"
            class="opacity-0 group-hover:opacity-100 text-arena-400 hover:text-arena-100 transition text-xs"
            title="Copiar"
          >📋</button>
        </span>
      `;
        } else {
            tdToken.innerHTML = '<span class="text-arena-500 italic text-xs">—</span>';
        }

        const tdStatus = document.createElement('td');
        tdStatus.className = 'px-4 py-3';
        tdStatus.innerHTML = renderBadgeStatus(item.status);

        const tdQtd = document.createElement('td');
        tdQtd.className = 'px-4 py-3 text-right tabular-nums text-arena-100';
        tdQtd.textContent = item.quantity.toLocaleString('pt-BR');

        const tdValor = document.createElement('td');
        tdValor.className = `px-4 py-3 text-right tabular-nums font-semibold ${item.totalPrice === 0 ? 'text-arena-400' : 'text-trofeu-500'
            }`;
        tdValor.textContent = item.totalPrice === 0 ? 'Grátis' : formatKz(item.totalPrice);

        const tdVendedor = document.createElement('td');
        tdVendedor.className = 'px-4 py-3 text-xs truncate max-w-[140px]';
        if (item.createdByName) {
            tdVendedor.innerHTML = `
        <button type="button" class="text-arena-300 hover:text-sangue-500 hover:underline transition text-left truncate w-full" data-drill="${item.createdByEmail ?? item.createdByName}">
          ${item.createdByName}
        </button>
      `;
        } else {
            tdVendedor.innerHTML = '<span class="text-arena-500 italic">—</span>';
        }

        const tdData = document.createElement('td');
        tdData.className = 'px-4 py-3 text-arena-400 text-xs tabular-nums';
        tdData.textContent = formatarDataCurta(item.createdAt);

        tr.appendChild(tdToken);
        tr.appendChild(tdStatus);
        tr.appendChild(tdQtd);
        tr.appendChild(tdValor);
        tr.appendChild(tdVendedor);
        tr.appendChild(tdData);

        tr.addEventListener('click', (e) => {
            const target = e.target as HTMLElement;

            if (target.dataset.copiar) {
                e.stopPropagation();
                navigator.clipboard.writeText(target.dataset.copiar);
                showToast({ message: 'Token copiado!', type: 'success', duration: 1500 });
                return;
            }

            if (target.dataset.drill) {
                e.stopPropagation();
                const termo = target.dataset.drill;
                termoAtual = termo;
                executarBusca();
                const input = tabContentRef?.querySelector<HTMLInputElement>('input[type="text"]');
                if (input) input.value = termo;
                return;
            }

            abrirModalDetalhes(item);
        });

        tbody.appendChild(tr);
    });

    tabela.appendChild(tbody);
    wrapper.appendChild(tabela);
    resultsRef.appendChild(wrapper);

    // ── Rodapé totalizador ──
    const totalVotos = ordenados.reduce((acc, r) => acc + r.quantity, 0);
    const totalValor = ordenados.reduce((acc, r) => acc + r.totalPrice, 0);

    const rodape = document.createElement('div');
    rodape.className =
        'flex items-center justify-between px-4 py-3 bg-arena-800/30 border-t border-arena-800 text-xs';
    rodape.innerHTML = `
    <span class="text-arena-300 uppercase tracking-wider font-bold">Total</span>
    <div class="flex items-center gap-6">
      <span class="text-arena-300">
        <span class="text-arena-100 font-bold tabular-nums">${totalVotos.toLocaleString('pt-BR')}</span> votos
      </span>
      <span class="text-trofeu-500 font-bold tabular-nums">${formatKz(totalValor)}</span>
    </div>
  `;
    resultsRef.appendChild(rodape);
}

// ============================================================
// KPIs RESUMO
// ============================================================

function atualizarKpis(): void {
    if (!kpisRef) return;

    const total = resultados.length;

    if (total === 0) {
        kpisRef.innerHTML = '';
        return;
    }

    const totalVotos = resultados.reduce((acc, r) => acc + r.quantity, 0);
    const totalUsados = resultados.filter((r) => r.status === 'USED').length;
    const valorTotal = resultados.reduce((acc, r) => acc + r.totalPrice, 0);

    kpisRef.innerHTML = `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      ${criarKpi('📊', 'Tokens', String(total), 'text-arena-100')}
      ${criarKpi('🗳️', 'Votos totais', totalVotos.toLocaleString('pt-BR'), 'text-arena-100')}
      ${criarKpi('✅', 'Usados', `${totalUsados}/${total}`, 'text-erro-500')}
      ${criarKpi('💰', 'Valor total', formatKz(valorTotal), 'text-trofeu-500')}
    </div>
  `;
}

function criarKpi(icon: string, label: string, valor: string, cor: string): string {
    return `
    <div class="p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-1.5">
      <span class="text-xl">${icon}</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">${label}</span>
      <span class="text-xl font-black ${cor} truncate">${valor}</span>
    </div>
  `;
}

// ============================================================
// BADGE DE STATUS
// ============================================================

function renderBadgeStatus(status: string): string {
    const config: Record<string, { label: string; classe: string }> = {
        USED: {
            label: '● Usado',
            classe: 'bg-erro-500/15 text-erro-500 border-erro-500/30',
        },
        AVAILABLE: {
            label: '● Disponível',
            classe: 'bg-sucesso-500/15 text-sucesso-500 border-sucesso-500/30',
        },
        EXPIRED: {
            label: '● Expirado',
            classe: 'bg-trofeu-500/15 text-trofeu-500 border-trofeu-500/30',
        },
    };

    const cfg = config[status] ?? {
        label: status,
        classe: 'bg-arena-800 text-arena-300 border-arena-700',
    };

    return `<span class="inline-block px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${cfg.classe}">${cfg.label}</span>`;
}

function labelStatus(status: string): string {
    return status === 'USED'
        ? 'Usado'
        : status === 'AVAILABLE'
            ? 'Disponível'
            : status === 'EXPIRED'
                ? 'Expirado'
                : status;
}

// ============================================================
// EXPORTAR CSV — TOKENS
// ============================================================

function exportarCSV(): void {
    const filtrados = aplicarFiltros();

    if (filtrados.length === 0) {
        showToast({ message: 'Nada pra exportar.', type: 'info' });
        return;
    }

    const headers = [
        'Token',
        'Status',
        'Quantidade',
        'Valor (Kz)',
        'Vendido por',
        'Email do vendedor',
        'Criado em',
        'Expira em',
        'Usado por',
        'Email do usuário',
        'Usado em',
        'Votou em',
        'Nome real do gladiador',
    ];

    const linhas = filtrados.map((r) => [
        r.token || '',
        r.status,
        String(r.quantity),
        String(r.totalPrice),
        r.createdByName ?? '',
        r.createdByEmail ?? '',
        formatarDataHoraCSV(r.createdAt),
        formatarDataHoraCSV(r.expiresAt),
        r.usedByName ?? '',
        r.usedByEmail ?? '',
        r.usedAt ? formatarDataHoraCSV(r.usedAt) : '',
        r.votedForStageName ?? '',
        r.votedForName ?? '',
    ]);

    const escapar = (v: string) => {
        if (v.includes(';') || v.includes('"') || v.includes('\n')) {
            return `"${v.replace(/"/g, '""')}"`;
        }
        return v;
    };

    const SEPARADOR = ';';
    const csv = [
        headers.map(escapar).join(SEPARADOR),
        ...linhas.map((l) => l.map(escapar).join(SEPARADOR)),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const agora = new Date();
    const dataStr = agora.toISOString().slice(0, 19).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `auditoria-${dataStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
        message: `${filtrados.length} registros exportados.`,
        type: 'success',
    });
}

function formatarDataHoraCSV(iso: string): string {
    const d = new Date(iso);
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const ano = d.getFullYear();
    const hora = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dia}/${mes}/${ano} ${hora}:${min}`;
}

// ============================================================
// ESTADOS VAZIOS — TOKENS
// ============================================================

function renderEmptyInicial(): void {
    if (!resultsRef) return;
    resultsRef.innerHTML = '';
    resultsRef.appendChild(
        EmptyState({
            icon: '🔎',
            title: 'Digite para buscar',
            description:
                'Busque por código do token (ex: LR-BC9407FE), email (ex: eleitor1@gmail.com) ou nome de gladiador (ex: Colombiano).',
        }),
    );
}

function renderDicaMinimo(): void {
    if (!resultsRef) return;
    resultsRef.innerHTML = '';
    resultsRef.appendChild(
        EmptyState({
            icon: '✏️',
            title: 'Continue digitando',
            description: 'Digite pelo menos 2 caracteres para buscar.',
        }),
    );
}

function renderSemResultado(): void {
    if (!resultsRef) return;
    resultsRef.innerHTML = '';
    resultsRef.appendChild(
        EmptyState({
            icon: '🔍',
            title: 'Nenhum resultado',
            description: `Nada encontrado para "${termoAtual}".`,
        }),
    );
}

// ============================================================
// MODAL: DETALHES DO TOKEN
// ============================================================

function abrirModalDetalhes(item: TokenAuditItem): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const statusBox = document.createElement('div');
    statusBox.className = 'text-sm';
    statusBox.innerHTML = renderBadgeStatus(item.status);
    conteudo.appendChild(statusBox);

    conteudo.appendChild(
        criarSecao('Compra', [
            ['Código', item.token || '—'],
            [
                'Quantidade',
                `${item.quantity.toLocaleString('pt-BR')} voto${item.quantity === 1 ? '' : 's'}`,
            ],
            ['Valor total', item.totalPrice === 0 ? 'Grátis' : formatKz(item.totalPrice)],
            ['Criado em', formatDateTime(item.createdAt)],
            ['Expira em', formatDateTime(item.expiresAt)],
        ]),
    );

    conteudo.appendChild(
        criarSecao('Vendido por', [
            ['Nome', item.createdByName ?? '—'],
            ['Email', item.createdByEmail ?? '—'],
        ]),
    );

    if (item.usedAt) {
        conteudo.appendChild(
            criarSecao('Usado por', [
                ['Nome', item.usedByName ?? '—'],
                ['Email', item.usedByEmail ?? '—'],
                ['Usado em', formatDateTime(item.usedAt)],
            ]),
        );
    }

    if (item.votedForId) {
        conteudo.appendChild(
            criarSecao('Votou em', [
                ['Gladiador', item.votedForStageName ?? '—'],
                ['Nome real', item.votedForName ?? '—'],
            ]),
        );
    }

    const modal = Modal({
        title: `Token ${item.token || 'sem código'}`,
        content: conteudo,
    });
    document.body.appendChild(modal.element);
}



function criarSecao(titulo: string, linhas: [string, string][]): HTMLElement {
    const secao = document.createElement('div');
    secao.className = 'flex flex-col gap-2';

    const header = document.createElement('p');
    header.className =
        'text-[10px] font-bold text-arena-300 uppercase tracking-wider pb-1 border-b border-arena-800';
    header.textContent = titulo;
    secao.appendChild(header);

    linhas.forEach(([label, valor]) => {
        const linha = document.createElement('div');
        linha.className = 'flex items-baseline justify-between gap-4 text-sm';
        linha.innerHTML = `
      <span class="text-arena-300 flex-shrink-0">${label}</span>
      <span class="text-arena-100 font-semibold text-right truncate">${valor}</span>
    `;
        secao.appendChild(linha);
    });

    return secao;
}


// ============================================================
// ABA: GLADIADORES
// ============================================================

async function montarAbaGladiadores(): Promise<void> {
    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';
    tabContentRef.appendChild(LoadingState('A carregar eventos...'));

    try {
        if (eventosCache.length === 0) {
            const eventos = await api.getEventos();
            eventosCache = eventos.sort(
                (a, b) =>
                    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            );
        }

        tabContentRef.innerHTML = '';

        tabContentRef.appendChild(criarSeletorEvento());

        const cardsContainer = document.createElement('div');
        cardsContainer.id = 'gladiadores-cards';
        cardsContainer.className = 'px-6 pb-6';
        tabContentRef.appendChild(cardsContainer);

        if (eventoSelecionadoId) {
            await carregarGladiadores();
        } else {
            renderEmptyGladiadores();
        }
    } catch (err) {
        tabContentRef.innerHTML = '';
        tabContentRef.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar eventos',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => montarAbaGladiadores(),
            }),
        );
    }
}

function criarSeletorEvento(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className =
        'px-6 pt-4 pb-4 flex flex-col sm:flex-row sm:items-center gap-3';

    const label = document.createElement('span');
    label.className =
        'text-[10px] font-bold text-arena-300 uppercase tracking-wider';
    label.textContent = 'Evento:';
    wrapper.appendChild(label);

    const select = document.createElement('select');
    select.className =
        'flex-1 sm:max-w-md px-4 py-2.5 rounded-xl bg-arena-900 border border-arena-800 text-arena-100 text-sm font-semibold focus:outline-none focus:border-sangue-500 focus:ring-2 focus:ring-sangue-500/30 transition cursor-pointer';

    const optEmpty = document.createElement('option');
    optEmpty.value = '';
    optEmpty.textContent = 'Selecione um evento...';
    select.appendChild(optEmpty);

    eventosCache.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = e.id;
        const emoji =
            e.status === 'ACTIVE' ? '🟢' : e.status === 'FINISHED' ? '⚪' : '📝';
        opt.textContent = `${emoji} ${e.name}`;
        if (e.id === eventoSelecionadoId) opt.selected = true;
        select.appendChild(opt);
    });

    select.addEventListener('change', async () => {
        eventoSelecionadoId = select.value;
        if (!eventoSelecionadoId) {
            gladiadoresCache = [];
            renderEmptyGladiadores();
            return;
        }
        await carregarGladiadores();
    });

    wrapper.appendChild(select);
    return wrapper;
}

async function carregarGladiadores(): Promise<void> {
    const container = document.getElementById('gladiadores-cards');
    if (!container) return;

    container.innerHTML = '';
    container.appendChild(LoadingState('A carregar ranking...'));

    try {
        const data = await api.getPlacarParcial(eventoSelecionadoId);
        gladiadoresCache = data;
        renderCardsGladiadores();
    } catch (err) {
        container.innerHTML = '';
        container.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar ranking',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
            }),
        );
    }
}

function renderEmptyGladiadores(): void {
    const container = document.getElementById('gladiadores-cards');
    if (!container) return;
    container.innerHTML = '';
    container.appendChild(
        EmptyState({
            icon: '🏆',
            title: 'Escolha um evento',
            description:
                'Selecione um evento acima pra ver o ranking dos gladiadores e gerar fichas individuais.',
        }),
    );
}

function renderCardsGladiadores(): void {
    const container = document.getElementById('gladiadores-cards');
    if (!container) return;

    const evento = eventosCache.find((e) => e.id === eventoSelecionadoId);
    if (!evento) return;

    container.innerHTML = '';

    if (gladiadoresCache.length === 0) {
        container.appendChild(
            EmptyState({
                icon: '👥',
                title: 'Nenhum gladiador neste evento',
                description: 'Esse evento não tem gladiadores cadastrados.',
            }),
        );
        return;
    }

    const ordenados = [...gladiadoresCache].sort(
        (a, b) => (b.totalVotes ?? 0) - (a.totalVotes ?? 0),
    );
    const totalVotos = ordenados.reduce(
        (acc, g) => acc + (g.totalVotes ?? 0),
        0,
    );
    const maiorVotos = ordenados[0]?.totalVotes ?? 0;

    // ── Barra de ações do evento ──
    const acoesBar = document.createElement('div');
    acoesBar.className =
        'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 pb-4 border-b border-arena-800';

    acoesBar.innerHTML = `
    <div class="flex flex-col gap-0.5">
      <span class="text-xs text-arena-300 uppercase tracking-wider font-bold">${evento.status === 'ACTIVE'
            ? '🟢 Evento ativo'
            : evento.status === 'FINISHED'
                ? '⚪ Evento encerrado'
                : '📝 Rascunho'
        }</span>
      <span class="text-sm font-semibold text-arena-100">${evento.name}</span>
      <span class="text-xs text-arena-400">${ordenados.length} gladiador${ordenados.length === 1 ? '' : 'es'
        } · ${totalVotos.toLocaleString('pt-BR')} votos totais</span>
    </div>
  `;

    const btnExportarEvento = document.createElement('button');
    btnExportarEvento.type = 'button';
    btnExportarEvento.className =
        'px-4 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-bold transition active:scale-[0.98] flex items-center gap-1.5 self-start sm:self-auto';
    btnExportarEvento.innerHTML = '<span>📥</span><span>Exportar ranking CSV</span>';
    btnExportarEvento.addEventListener('click', () =>
        exportarCSVGladiadores(evento, ordenados, totalVotos),
    );
    acoesBar.appendChild(btnExportarEvento);

    container.appendChild(acoesBar);

    // ── Grid ──
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

    ordenados.forEach((g, idx) => {
        const isLeader = maiorVotos > 0 && (g.totalVotes ?? 0) === maiorVotos;
        grid.appendChild(
            criarCardGladiadorFicha(g, idx, isLeader, ordenados, evento, totalVotos),
        );
    });

    container.appendChild(grid);
}

function criarCardGladiadorFicha(
    g: Gladiador,
    posicao: number,
    isLeader: boolean,
    todos: Gladiador[],
    evento: EventListItem,
    totalVotos: number,
): HTMLElement {
    const card = document.createElement('div');
    card.className = [
        'p-4 rounded-2xl border flex flex-col gap-3',
        isLeader
            ? 'bg-trofeu-500/5 border-trofeu-500/40'
            : 'bg-arena-900 border-arena-800',
    ].join(' ');

    const iniciais = g.stageName.charAt(0).toUpperCase();
    const votos = g.totalVotes ?? 0;
    const pct = totalVotos > 0 ? Math.round((votos / totalVotos) * 100) : 0;
    const medalha =
        posicao === 0 ? '🏆' : posicao === 1 ? '🥈' : posicao === 2 ? '🥉' : `${posicao + 1}º`;

    const nomeCor = isLeader ? 'text-trofeu-500' : 'text-arena-100';
    const votosCor = isLeader ? 'text-trofeu-500' : 'text-arena-100';
    const barraCor = isLeader ? 'bg-trofeu-500' : 'bg-sangue-500';

    const topo = document.createElement('div');
    topo.className = 'flex items-center gap-3';
    topo.innerHTML = `
    <div class="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center bg-arena-800 flex-shrink-0 ${isLeader ? 'ring-2 ring-trofeu-500' : 'ring-1 ring-arena-700'
        }">
      ${g.photoUrl
            ? `<img src="${g.photoUrl}" alt="${g.stageName}" class="w-full h-full object-cover" />`
            : `<span class="text-lg font-black text-arena-500">${iniciais}</span>`
        }
    </div>
    <div class="flex flex-col min-w-0 flex-1">
      <span class="text-xs text-arena-300">${medalha}</span>
      <span class="font-bold ${nomeCor} truncate">${g.stageName}</span>
      <span class="text-xs text-arena-400 truncate">${g.name}</span>
    </div>
  `;
    card.appendChild(topo);

    const votosBloco = document.createElement('div');
    votosBloco.className = 'flex flex-col gap-2';
    votosBloco.innerHTML = `
    <div class="flex items-baseline gap-1.5">
      <span class="text-2xl font-black ${votosCor}">${votos.toLocaleString('pt-BR')}</span>
      <span class="text-xs text-arena-400">${votos === 1 ? 'voto' : 'votos'}</span>
      <span class="text-xs text-arena-300 ml-auto font-semibold">${pct}%</span>
    </div>
    <div class="h-1.5 rounded-full bg-arena-800 overflow-hidden">
      <div class="h-full rounded-full ${barraCor} transition-all duration-700" style="width: ${pct}%"></div>
    </div>
  `;
    card.appendChild(votosBloco);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
        'w-full py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-bold transition active:scale-[0.98] flex items-center justify-center gap-1.5';
    btn.innerHTML = '<span>🖨️</span><span>Imprimir ficha</span>';
    btn.addEventListener('click', () =>
        imprimirFicha(g, posicao, todos, evento, totalVotos),
    );
    card.appendChild(btn);

    return card;
}

// ============================================================
// IMPRESSÃO DA FICHA (A4)
// ==========================================================
// ============================================================
// DOCUMENTOS — ROTEADOR
// ------------------------------------------------------------
// FINISHED + vencedor    → Certificado de Campeão
// FINISHED + outros      → Ficha de Participação
// ACTIVE ou DRAFT        → Ficha Técnica
// ============================================================

function imprimirFicha(
    g: Gladiador,
    posicao: number,
    todos: Gladiador[],
    evento: EventListItem,
    totalVotos: number,
): void {
    if (evento.status === 'FINISHED') {
        // Verifica se é o vencedor oficial
        // (usa o campo do backend se existir; senão, posição 0)
        const isVencedor =
            evento.winnerStageName === g.stageName ||
            (evento.winnerStageName === null && posicao === 0);

        if (isVencedor) {
            gerarCertificadoCampeao(g, posicao, todos, evento, totalVotos);
        } else {
            gerarFichaParticipacao(g, posicao, todos, evento, totalVotos);
        }
    } else {
        gerarFichaTecnica(g, posicao, todos, evento, totalVotos);
    }
}

// ============================================================
// CERTIFICADO DE CAMPEÃO (A4 — paisagem não, retrato sim)
// ------------------------------------------------------------
// Só pra vencedor de evento FINISHED.
// Layout cerimonial: moldura dupla, marca d'água, brasão,
// linha de assinatura + espaço pra carimbo.
// ============================================================

function gerarCertificadoCampeao(
    g: Gladiador,
    posicao: number,
    todos: Gladiador[],
    evento: EventListItem,
    totalVotos: number,
): void {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    // ─── Constantes milimétricas (A4 = 210 × 297 mm) ───
    const PAGE_W = 210;
    const PAGE_H = 297;
    const CENTER_X = PAGE_W / 2;             // 105mm
    const OUTER_MARGIN = 12;                  // moldura externa
    const INNER_MARGIN = 20;                  // margem do conteúdo
    const CONTENT_W = PAGE_W - INNER_MARGIN * 2; // 170mm

    const votos = g.totalVotes ?? 0;
    const pct = totalVotos > 0 ? Math.round((votos / totalVotos) * 100) : 0;

    const agora = new Date();
    const dataLonga = agora.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
    const mesAno = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;

    // ─── Número de série (Nº 2026-BTL-OURO-001) ───
    const iniciaisEvento = evento.name
        .split(' ')
        .map((p) => p.charAt(0))
        .join('')
        .toUpperCase()
        .slice(0, 4);
    const serial = `Nº ${mesAno.substring(0, 4)}-${iniciaisEvento}-001`;

    // ────────────────────────────────────────────────────────
    // 1. MARCA D'ÁGUA (texto grande, cinza claríssimo, centralizado)
    // ────────────────────────────────────────────────────────
    // ⚠️ Quando tiver o PNG do microfone, substitui este bloco
    //     pelo bloco marcado "MARCA D'ÁGUA — VERSÃO IMAGEM" abaixo.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(72);
    doc.setTextColor(220, 220, 220); // quase branco
    doc.text('RRPL', CENTER_X, 155, { align: 'center', angle: -30 });
    doc.setTextColor(230, 230, 230);        // ← segundo mais claro (efeito profundidade)
    doc.text('RRPL', CENTER_X, 240, { align: 'center', angle: -30 });

    // ═══════════════════════════════════════════════════════
    // MARCA D'ÁGUA — VERSÃO IMAGEM (descomenta quando tiver PNG)
    // ═══════════════════════════════════════════════════════
    // Coloca o arquivo em: admin/public/assets/microfone.png
    // O Vite serve como: /assets/microfone.png
    //
    // try {
    //   doc.setGState(doc.GState({ opacity: 0.08 }));
    //   doc.addImage(
    //     '/assets/microfone.png',
    //     'PNG',
    //     CENTER_X - 40, 120,   // x, y (canto sup esq da img)
    //     80, 80,                // largura, altura
    //     undefined,
    //     'FAST'
    //   );
    //   doc.setGState(doc.GState({ opacity: 1 }));
    // } catch { /* fallback silencioso */ }

    // ────────────────────────────────────────────────────────
    // 2. MOLDURA DUPLA
    // ────────────────────────────────────────────────────────
    // Externa (grossa)
    doc.setDrawColor(180, 140, 60); // dourado discreto
    doc.setLineWidth(1.2);
    doc.rect(OUTER_MARGIN, OUTER_MARGIN, PAGE_W - OUTER_MARGIN * 2, PAGE_H - OUTER_MARGIN * 2);

    // Interna (fina)
    doc.setDrawColor(200, 170, 100);
    doc.setLineWidth(0.3);
    doc.rect(
        OUTER_MARGIN + 3,
        OUTER_MARGIN + 3,
        PAGE_W - (OUTER_MARGIN + 3) * 2,
        PAGE_H - (OUTER_MARGIN + 3) * 2,
    );

    // ────────────────────────────────────────────────────────
    // 3. CABEÇALHO — NOME DA LIGA
    // ────────────────────────────────────────────────────────
    let y = 32;

    // "REIS DO ROMPIMENTO" (linha 1)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(30, 30, 30);
    doc.text('REIS DO ROMPIMENTO', CENTER_X, y, { align: 'center' });

    // "PRIMEIRA LIGA" (linha 2)
    y += 7;
    doc.setFontSize(11);
    doc.setTextColor(120, 100, 60);
    doc.text('PRIMEIRA LIGA', CENTER_X, y, { align: 'center' });

    // Linha decorativa entre nome e certificado
    y += 5;
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(0.6);
    doc.line(CENTER_X - 30, y, CENTER_X + 30, y);

    // ────────────────────────────────────────────────────────
    // 4. TÍTULO — CERTIFICADO DE CAMPEÃO
    // ────────────────────────────────────────────────────────
    y += 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.setTextColor(0, 0, 0);
    doc.text('CERTIFICADO', CENTER_X, y, { align: 'center' });

    y += 10;
    doc.setFontSize(13);
    doc.setTextColor(120, 100, 60);
    doc.text('DE CAMPEÃO', CENTER_X, y, { align: 'center' });

    // ────────────────────────────────────────────────────────
    // 5. BRASÃO — 🏆 (emoji) com círculo decorativo
    // ────────────────────────────────────────────────────────
    y += 25;

    // Círculo externo (moldura do brasão)
    doc.setDrawColor(180, 140, 60);
    doc.setLineWidth(0.6);
    doc.circle(CENTER_X, y, 14);

    // Círculo interno
    doc.setDrawColor(210, 180, 110);
    doc.setLineWidth(0.2);
    doc.circle(CENTER_X, y, 12.5);

    // ── Troféu vetorial (desenhado em código) ──
    const TROFEU_W = 12;       // largura total
    const TROFEU_H = 9;        // altura da taça
    const COR_DOURADA: [number, number, number] = [200, 160, 60];

    // Taça (bowl — parte de cima do troféu)
    doc.setFillColor(...COR_DOURADA);
    // Retângulo central (taça)
    doc.roundedRect(
        CENTER_X - TROFEU_W / 2,
        y - TROFEU_H / 2 - 1,
        TROFEU_W,
        TROFEU_H,
        2,
        2,
        'F',
    );

    // Alças (esquerda e direita) — arcos
    doc.setLineWidth(0.8);
    doc.setDrawColor(...COR_DOURADA);
    // Alça esquerda
    doc.circle(CENTER_X - TROFEU_W / 2 - 1, y - 1, 2.5, 'S');
    // Alça direita
    doc.circle(CENTER_X + TROFEU_W / 2 + 1, y - 1, 2.5, 'S');

    // Haste (stem) — retângulo vertical estreito
    doc.setFillColor(...COR_DOURADA);
    doc.rect(CENTER_X - 0.8, y + TROFEU_H / 2 - 1, 1.6, 3, 'F');

    // Base (pedestal)
    doc.roundedRect(
        CENTER_X - TROFEU_W / 2 + 1,
        y + TROFEU_H / 2 + 2,
        TROFEU_W - 2,
        2.5,
        0.8,
        0.8,
        'F',
    );

    // Brilho (reflexo) — linha clara no topo da taça
    doc.setDrawColor(255, 230, 160);
    doc.setLineWidth(0.3);
    doc.line(
        CENTER_X - TROFEU_W / 2 + 2,
        y - TROFEU_H / 2 + 1.5,
        CENTER_X - TROFEU_W / 2 + 4,
        y - TROFEU_H / 2 + 1.5,
    );


    // ────────────────────────────────────────────────────────
    // 6. CORPO — FÓRMULA CERIMONIAL
    // ────────────────────────────────────────────────────────
    y += 24;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);
    doc.text('Certificamos que', CENTER_X, y, { align: 'center' });

    // ─── NOME ARTÍSTICO (protagonista) ───
    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(0, 0, 0);

    const nomeLinhas = doc.splitTextToSize(g.stageName, CONTENT_W - 40);
    doc.text(nomeLinhas, CENTER_X, y, { align: 'center' });
    y += nomeLinhas.length * 10;

    // ─── NOME REAL (pequeno, entre parênteses) ───
    y += 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(120, 120, 120);
    doc.text(`(${g.name})`, CENTER_X, y, { align: 'center' });

    // ─── FRASE — 1ª linha ───
    y += 12;
    doc.setFontSize(12);
    doc.setTextColor(60, 60, 60);
    doc.text('foi consagrado(a) campeão(ã) da noite', CENTER_X, y, { align: 'center' });

    // ─── FRASE — 2ª linha (evento) ───
    y += 7;
    const eventoLinhas = doc.splitTextToSize(
        `do evento "${evento.name}"`,
        CONTENT_W - 30,
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    doc.text(eventoLinhas[0] ?? eventoLinhas[0], CENTER_X, y, { align: 'center' });

    // ─── FRASE — números ───
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);
    doc.text(
        `conquistando ${votos.toLocaleString('pt-BR')} votos,`,
        CENTER_X,
        y,
        { align: 'center' },
    );

    y += 6;
    doc.text(
        `representando ${pct}% do total dos votos válidos`,
        CENTER_X,
        y,
        { align: 'center' },
    );

    // ────────────────────────────────────────────────────────
    // 7. ASSINATURA + CARIMBO (parte inferior)
    // ────────────────────────────────────────────────────────
    const ASSIN_Y = 245;

    // ── Linha de assinatura (esquerda) ──
    const ASSIN_X_INI = 30;
    const ASSIN_X_FIM = 100;
    doc.setDrawColor(120, 120, 120);
    doc.setLineWidth(0.3);
    doc.line(ASSIN_X_INI, ASSIN_Y, ASSIN_X_FIM, ASSIN_Y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(
        'Responsável da Liga',
        (ASSIN_X_INI + ASSIN_X_FIM) / 2,
        ASSIN_Y + 5,
        { align: 'center' },
    );

    // ── Moldura de carimbo (direita) ──
    const CARIMBO_X = 130;
    const CARIMBO_W = 50;
    const CARIMBO_H = 25;
    const CARIMBO_Y = ASSIN_Y - 18;

    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.rect(CARIMBO_X, CARIMBO_Y, CARIMBO_W, CARIMBO_H);

    doc.setFontSize(8);
    doc.setTextColor(180, 180, 180);
    doc.text(
        'CARIMBO DA LIGA',
        CARIMBO_X + CARIMBO_W / 2,
        CARIMBO_Y + CARIMBO_H / 2 + 1,
        { align: 'center' },
    );

    // ────────────────────────────────────────────────────────
    // 8. RODAPÉ — emissão + número de série
    // ────────────────────────────────────────────────────────
    const FOOTER_Y = PAGE_H - 25;

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(INNER_MARGIN, FOOTER_Y - 5, PAGE_W - INNER_MARGIN, FOOTER_Y - 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
        `Emitido pelo sistema RRPL · ${dataLonga}`,
        CENTER_X,
        FOOTER_Y,
        { align: 'center' },
    );

    // Número de série — canto direito do rodapé
    doc.setFontSize(7);
    doc.setTextColor(180, 180, 180);
    doc.text(serial, PAGE_W - INNER_MARGIN, FOOTER_Y + 6, { align: 'right' });

    // ────────────────────────────────────────────────────────
    // DOWNLOAD
    // ────────────────────────────────────────────────────────
    const eventoSlug = evento.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const gladiadorSlug = g.stageName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dataSlug = agora.toISOString().slice(0, 10);

    doc.save(`certificado-${gladiadorSlug}-${eventoSlug}-${dataSlug}.pdf`);

    showToast({ message: 'Certificado gerado!', type: 'success' });
}

// ============================================================
// FICHA DE PARTICIPAÇÃO (evento FINISHED, não vencedor)
// ------------------------------------------------------------
// Versão sóbria — sem moldura cerimonial, mas mantém elegância.
// ============================================================

function gerarFichaParticipacao(
    g: Gladiador,
    posicao: number,
    todos: Gladiador[],
    evento: EventListItem,
    totalVotos: number,
): void {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const PAGE_W = 210;
    const PAGE_H = 297;
    const CENTER_X = PAGE_W / 2;
    const MARGIN = 20;
    const CONTENT_W = PAGE_W - MARGIN * 2;

    const votos = g.totalVotes ?? 0;
    const pct = totalVotos > 0 ? Math.round((votos / totalVotos) * 100) : 0;
    const agora = new Date();
    const dataCurta = agora.toLocaleDateString('pt-BR');

    let y = 30;

    // ── Cabeçalho ──
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text('REIS DO ROMPIMENTO PRIMEIRA LIGA', CENTER_X, y, { align: 'center' });

    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text('Ficha de Participação', CENTER_X, y, { align: 'center' });

    y += 5;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);

    // ── Nome do gladiador ──
    y += 20;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text(`${posicao + 1}º LUGAR`, CENTER_X, y, { align: 'center' });

    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(0, 0, 0);
    const nomeLinhas = doc.splitTextToSize(g.stageName, CONTENT_W);
    doc.text(nomeLinhas, CENTER_X, y, { align: 'center' });
    y += nomeLinhas.length * 9;

    y += 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text(g.name, CENTER_X, y, { align: 'center' });

    // ── Caixa de votos ──
    y += 15;
    doc.setFillColor(245, 245, 245);
    doc.roundedRect(MARGIN, y, CONTENT_W, 35, 3, 3, 'F');

    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text('TOTAL DE VOTOS RECEBIDOS', CENTER_X, y + 8, { align: 'center' });

    doc.setFontSize(30);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(votos.toLocaleString('pt-BR'), CENTER_X, y + 22, { align: 'center' });

    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.setFont('helvetica', 'normal');
    doc.text(`${pct}% do total do evento`, CENTER_X, y + 30, { align: 'center' });

    y += 35;

    // ── Info do evento ──
    y += 12;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text('INFORMAÇÕES DO EVENTO', MARGIN, y);

    y += 3;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 7;

    const info: [string, string][] = [
        ['Evento', evento.name],
        ['Status', 'Encerrado'],
        ['Total do evento', `${totalVotos.toLocaleString('pt-BR')} votos`],
        ['Posição', `${posicao + 1}º de ${todos.length}`],
    ];

    doc.setFontSize(10);
    info.forEach(([label, valor]) => {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120, 120, 120);
        doc.text(label, MARGIN, y);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        const vl = doc.splitTextToSize(valor, CONTENT_W - 60);
        doc.text(vl, PAGE_W - MARGIN, y, { align: 'right' });

        y += Math.max(1, vl.length) * 6;
    });

    // ── Rodapé ──
    const FOOTER_Y = PAGE_H - 20;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, FOOTER_Y - 4, PAGE_W - MARGIN, FOOTER_Y - 4);

    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont('helvetica', 'normal');
    doc.text(`Emitido pelo sistema RRPL · ${dataCurta}`, CENTER_X, FOOTER_Y, {
        align: 'center',
    });

    // ── Download ──
    const eventoSlug = evento.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const gladiadorSlug = g.stageName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dataSlug = agora.toISOString().slice(0, 10);

    doc.save(`ficha-${gladiadorSlug}-${eventoSlug}-${dataSlug}.pdf`);
    showToast({ message: 'Ficha gerada!', type: 'success' });
}

// ============================================================
// FICHA TÉCNICA (evento ACTIVE ou DRAFT)
// ------------------------------------------------------------
// Mantém o modelo anterior — sóbrio, técnico, sem cerimonial.
// ============================================================

function gerarFichaTecnica(
    g: Gladiador,
    posicao: number,
    todos: Gladiador[],
    evento: EventListItem,
    totalVotos: number,
): void {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const PAGE_W = 210;
    const PAGE_H = 297;
    const MARGIN = 20;
    const CONTENT_W = PAGE_W - MARGIN * 2;
    const CENTER_X = PAGE_W / 2;

    const votos = g.totalVotes ?? 0;
    const pct = totalVotos > 0 ? Math.round((votos / totalVotos) * 100) : 0;
    const agora = new Date();
    const dataCurta = agora.toLocaleDateString('pt-BR');
    const horaCurta = agora.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    });

    let y = 30;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('REIS DO ROMPIMENTO PRIMEIRA LIGA', CENTER_X, y, { align: 'center' });

    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text('Ficha Técnica · Parcial', CENTER_X, y, { align: 'center' });

    y += 4;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);

    // Nome
    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(0, 0, 0);
    const nl = doc.splitTextToSize(g.stageName, CONTENT_W);
    doc.text(nl, CENTER_X, y, { align: 'center' });
    y += nl.length * 9;

    y += 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text(g.name, CENTER_X, y, { align: 'center' });

    // Votos
    y += 14;
    doc.setFillColor(245, 245, 245);
    doc.roundedRect(MARGIN, y, CONTENT_W, 30, 3, 3, 'F');
    doc.setFontSize(8);
    doc.text('VOTOS RECEBIDOS ATÉ AGORA', CENTER_X, y + 7, { align: 'center' });
    doc.setFontSize(26);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(votos.toLocaleString('pt-BR'), CENTER_X, y + 20, { align: 'center' });
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.setFont('helvetica', 'normal');
    doc.text(`${pct}%`, CENTER_X, y + 27, { align: 'center' });

    y += 30;

    // Info evento
    y += 12;
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text('EVENTO', MARGIN, y);
    y += 3;
    doc.setDrawColor(200, 200, 200);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 7;

    const info: [string, string][] = [
        ['Evento', evento.name],
        ['Status', evento.status === 'ACTIVE' ? 'Ativo' : 'Rascunho'],
        ['Total parcial', `${totalVotos.toLocaleString('pt-BR')} votos`],
        ['Posição', `${posicao + 1}º de ${todos.length}`],
    ];

    doc.setFontSize(10);
    info.forEach(([label, valor]) => {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120, 120, 120);
        doc.text(label, MARGIN, y);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(valor, PAGE_W - MARGIN, y, { align: 'right' });
        y += 6;
    });

    // Rodapé
    const FOOTER_Y = PAGE_H - 20;
    doc.setDrawColor(200, 200, 200);
    doc.line(MARGIN, FOOTER_Y - 4, PAGE_W - MARGIN, FOOTER_Y - 4);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont('helvetica', 'normal');
    doc.text(
        `Emitido pelo sistema RRPL · ${dataCurta} às ${horaCurta}`,
        CENTER_X,
        FOOTER_Y,
        { align: 'center' },
    );

    const eventoSlug = evento.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const gladiadorSlug = g.stageName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dataSlug = agora.toISOString().slice(0, 10);

    doc.save(`ficha-${gladiadorSlug}-${eventoSlug}-${dataSlug}.pdf`);
    showToast({ message: 'Ficha gerada!', type: 'success' });
}



// ============================================================
// EXPORTAR CSV — GLADIADORES
// ============================================================

function exportarCSVGladiadores(
    evento: EventListItem,
    ordenados: Gladiador[],
    totalVotos: number,
): void {
    if (ordenados.length === 0) {
        showToast({ message: 'Nada pra exportar.', type: 'info' });
        return;
    }

    const headers = ['Posicao', 'Gladiador', 'Nome real', 'Votos', 'Percentual'];
    const linhas = ordenados.map((g, i) => {
        const votos = g.totalVotes ?? 0;
        const pct = totalVotos > 0 ? ((votos / totalVotos) * 100).toFixed(1) : '0';
        return [String(i + 1), g.stageName, g.name, String(votos), pct];
    });

    const escapar = (v: string) => {
        if (v.includes(';') || v.includes('"') || v.includes('\n')) {
            return `"${v.replace(/"/g, '""')}"`;
        }
        return v;
    };

    const SEPARADOR = ';';
    const csv = [
        `Evento${SEPARADOR}${escapar(evento.name)}`,
        `Total de votos${SEPARADOR}${totalVotos}`,
        '',
        headers.map(escapar).join(SEPARADOR),
        ...linhas.map((l) => l.map(escapar).join(SEPARADOR)),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const agora = new Date();
    const dataStr = agora.toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const eventoSlug = evento.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `ranking-${eventoSlug}-${dataStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
        message: `${ordenados.length} gladiadores exportados.`,
        type: 'success',
    });
}

// ============================================================
// HELPERS
// ============================================================

function compararValores(a: unknown, b: unknown): number {
    if (a === null || a === undefined) return -1;
    if (b === null || b === undefined) return 1;

    if (typeof a === 'number' && typeof b === 'number') return a - b;
    if (typeof a === 'string' && typeof b === 'string') {
        if (a.match(/^\d{4}-\d{2}-\d{2}/) && b.match(/^\d{4}-\d{2}-\d{2}/)) {
            return new Date(a).getTime() - new Date(b).getTime();
        }
        return a.localeCompare(b);
    }
    return 0;
}

function formatarDataCurta(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}