// ============================================================
// PÁGINA: Limites
// ------------------------------------------------------------
// Gestão de limites diários de votos por Caixa.
//   - Lista todos os Caixas com limite do dia
//   - Barra de busca por nome/email
//   - Barra de progresso visual (emitidos / limite)
//   - Seletor de data pra ver outro dia
//   - Modal pra alterar limite individual (exportado pro Dashboard)
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { showToast } from '../components/Toast';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';
import { formatNumber, getDataLocalISO } from '../lib/format';
import { navigate } from '../lib/router';
import type { CaixaLimitItem } from '../lib/type';

// ============================================================
// ESTADO DO MÓDULO
// ============================================================

let limitesCache: CaixaLimitItem[] = [];
let dataAtual = getDataLocalISO();
let termoBuscaAtual = '';

let contentRef: HTMLElement | null = null;
let subtitleRef: HTMLElement | null = null;
let resumoRef: HTMLElement | null = null;
let listContainerRef: HTMLElement | null = null;

// ============================================================
// PÁGINA
// ============================================================

export async function LimitesPage(): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    limitesCache = [];
    dataAtual = getDataLocalISO();
    termoBuscaAtual = '';
    contentRef = null;
    subtitleRef = null;
    resumoRef = null;
    listContainerRef = null;

    const content = document.createElement('div');
    const layout = AdminLayout({ activeRoute: '/limites', content });
    app.appendChild(layout);

    await carregarLimites(content);
}

// ============================================================
// CARREGAMENTO (API)
// ============================================================

async function carregarLimites(content: HTMLElement): Promise<void> {
    content.innerHTML = '';
    content.appendChild(LoadingState('A carregar limites...'));

    try {
        const limites = await api.getLimites(dataAtual);
        limitesCache = limites;
        montarEstrutura(content);
    } catch (err) {
        content.innerHTML = '';
        content.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar limites',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => carregarLimites(content),
            }),
        );
    }
}

// ============================================================
// MONTAGEM DA ESTRUTURA
// ============================================================

function montarEstrutura(content: HTMLElement): void {
    content.innerHTML = '';
    contentRef = content;

    // ── Header ──
    const header = document.createElement('div');
    header.className =
        'p-6 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4';

    const left = document.createElement('div');

    const title = document.createElement('h1');
    title.className = 'text-2xl font-bold text-arena-100';
    title.textContent = 'Limites';
    left.appendChild(title);

    subtitleRef = document.createElement('p');
    subtitleRef.className = 'text-sm text-arena-500 mt-1';
    left.appendChild(subtitleRef);

    header.appendChild(left);

    // ── CSS do calendário (1x) ──
    if (!document.getElementById('limites-date-style')) {
        const style = document.createElement('style');
        style.id = 'limites-date-style';
        style.textContent = `
      input[type="date"].date-picker-arena::-webkit-calendar-picker-indicator {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        cursor: pointer;
      }
      input[type="date"].date-picker-arena {
        color-scheme: dark;
      }
      input[type="date"].date-picker-arena:hover {
        border-color: #6B7280;
      }
      input[type="date"].date-picker-arena:focus {
        border-color: #E11D48;
      }
    `;
        document.head.appendChild(style);
    }

    // ── Date picker + botão Hoje ──
    const dateGroup = document.createElement('div');
    dateGroup.className = 'flex items-center gap-2';

    const dateWrapper = document.createElement('div');
    dateWrapper.className = 'relative';

    const dateLabel = document.createElement('label');
    dateLabel.className =
        'absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10';
    dateLabel.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
      <line x1="16" y1="2" x2="16" y2="6"></line>
      <line x1="8" y1="2" x2="8" y2="6"></line>
      <line x1="3" y1="10" x2="21" y2="10"></line>
    </svg>
  `;

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.value = dataAtual;
    dateInput.className =
        'date-picker-arena pl-10 pr-11 py-2.5 rounded-lg bg-arena-900 border border-arena-800 text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sangue-500/30 transition cursor-pointer hover:bg-arena-800';

    dateInput.addEventListener('change', () => {
        const novaData = dateInput.value;
        if (!novaData || novaData === dataAtual) return;
        dataAtual = novaData;
        carregarLimites(content);
    });

    const dateIconRight = document.createElement('span');
    dateIconRight.className =
        'absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none';
    dateIconRight.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#E5E7EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
      <line x1="16" y1="2" x2="16" y2="6"></line>
      <line x1="8" y1="2" x2="8" y2="6"></line>
      <line x1="3" y1="10" x2="21" y2="10"></line>
    </svg>
  `;

    dateWrapper.appendChild(dateLabel);
    dateWrapper.appendChild(dateInput);
    dateWrapper.appendChild(dateIconRight);

    const hoje = getDataLocalISO();
    const btnHoje = document.createElement('button');
    btnHoje.type = 'button';
    btnHoje.className =
        'px-3 py-2.5 rounded-lg bg-arena-900 hover:bg-sangue-500 text-arena-500 hover:text-white border border-arena-800 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98]';
    btnHoje.textContent = 'Hoje';
    btnHoje.title = 'Voltar para hoje';
    btnHoje.style.display = dataAtual === hoje ? 'none' : 'inline-flex';

    btnHoje.addEventListener('click', () => {
        dataAtual = hoje;
        carregarLimites(content);
    });

    dateGroup.appendChild(dateWrapper);
    dateGroup.appendChild(btnHoje);
    header.appendChild(dateGroup);

    content.appendChild(header);

    // ── Resumo ──
    resumoRef = document.createElement('div');
    resumoRef.className = 'px-6 pt-2';
    content.appendChild(resumoRef);

    // ── Barra de busca ──
    content.appendChild(criarBarraBusca());

    // ── Container da lista ──
    listContainerRef = document.createElement('div');
    listContainerRef.className = 'p-6 pt-4';
    content.appendChild(listContainerRef);

    atualizarTudo();
}

// ============================================================
// BARRA DE BUSCA
// ============================================================

function criarBarraBusca(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 pt-3';

    const box = document.createElement('div');
    box.className = 'relative w-full sm:max-w-md';

    const icone = document.createElement('span');
    icone.className =
        'absolute left-3 top-1/2 -translate-y-1/2 text-arena-400 pointer-events-none';
    icone.textContent = '🔍';

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Buscar por nome ou email...';
    input.value = termoBuscaAtual;
    input.className =
        'w-full pl-10 pr-10 py-2.5 rounded-lg bg-arena-900 border border-arena-800 text-arena-100 text-sm placeholder:text-arena-400 focus:outline-none focus:border-sangue-500 focus:ring-2 focus:ring-sangue-500/30 transition';

    const btnLimpar = document.createElement('button');
    btnLimpar.type = 'button';
    btnLimpar.className =
        'absolute right-3 top-1/2 -translate-y-1/2 text-arena-400 hover:text-arena-100 transition w-5 h-5 flex items-center justify-center rounded-full hover:bg-arena-800 text-xs';
    btnLimpar.textContent = '✕';
    btnLimpar.style.display = termoBuscaAtual ? 'flex' : 'none';

    input.addEventListener('input', () => {
        termoBuscaAtual = input.value;
        btnLimpar.style.display = input.value ? 'flex' : 'none';
        atualizarTudo();
    });

    btnLimpar.addEventListener('click', () => {
        termoBuscaAtual = '';
        input.value = '';
        btnLimpar.style.display = 'none';
        atualizarTudo();
        input.focus();
    });

    box.appendChild(icone);
    box.appendChild(input);
    box.appendChild(btnLimpar);
    wrapper.appendChild(box);

    return wrapper;
}

// ============================================================
// ATUALIZAR
// ============================================================

function atualizarTudo(): void {
    if (!listContainerRef || !subtitleRef || !resumoRef || !contentRef) return;

    const termo = termoBuscaAtual.trim().toLowerCase();
    const base = termo
        ? limitesCache.filter(
            (c) =>
                c.name.toLowerCase().includes(termo) ||
                c.email.toLowerCase().includes(termo),
        )
        : limitesCache;

    const ordenados = [...base].sort((a, b) => {
        const pctA = a.limiteHoje > 0 ? a.emitidosHoje / a.limiteHoje : 0;
        const pctB = b.limiteHoje > 0 ? b.emitidosHoje / b.limiteHoje : 0;
        if (pctB !== pctA) return pctB - pctA;
        return a.name.localeCompare(b.name);
    });

    subtitleRef.textContent = termo
        ? `${ordenados.length} de ${limitesCache.length} caixa(s) para "${termoBuscaAtual}"`
        : `${ordenados.length} caixa(s) em ${formatarDataBR(dataAtual)}`;

    atualizarResumo();

    listContainerRef.innerHTML = '';

    if (ordenados.length === 0) {
        listContainerRef.appendChild(
            EmptyState({
                icon: termo ? '🔍' : '👤',
                title: termo ? 'Nenhum caixa encontrado' : 'Nenhum caixa cadastrado',
                description: termo
                    ? `Nada encontrado para "${termoBuscaAtual}".`
                    : 'Cadastre um usuário com role "Caixa" pra definir limites diários.',
                actionLabel: termo ? undefined : 'Ir pra Usuários',
                onAction: termo ? undefined : () => navigate('/usuarios'),
            }),
        );
        return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

    ordenados.forEach((caixa) => {
        grid.appendChild(criarCardLimite(caixa, contentRef!));
    });

    listContainerRef.appendChild(grid);
}

// ============================================================
// RESUMO
// ============================================================

function atualizarResumo(): void {
    if (!resumoRef) return;

    const totalCaixas = limitesCache.length;
    const limiteTotal = limitesCache.reduce((acc, c) => acc + c.limiteHoje, 0);
    const emitidosTotal = limitesCache.reduce((acc, c) => acc + c.emitidosHoje, 0);
    const saldoTotal = limitesCache.reduce((acc, c) => acc + c.saldoDisponivel, 0);

    resumoRef.innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      ${criarStatResumo('👥', 'Caixas', String(totalCaixas), 'text-arena-100')}
      ${criarStatResumo('🎯', 'Limite total', formatNumber(limiteTotal), 'text-arena-100')}
      ${criarStatResumo('📤', 'Emitidos hoje', formatNumber(emitidosTotal), 'text-trofeu-500')}
      ${criarStatResumo('💰', 'Saldo disponível', formatNumber(saldoTotal), 'text-sucesso-500')}
    </div>
  `;
}

function criarStatResumo(
    icon: string,
    label: string,
    value: string,
    colorClass: string,
): string {
    return `
    <div class="p-3 rounded-xl bg-arena-900 border border-arena-800 flex flex-col gap-0.5">
      <span class="text-base">${icon}</span>
      <span class="text-[10px] text-arena-500 uppercase tracking-wider">${label}</span>
      <span class="text-base font-bold ${colorClass} truncate">${value}</span>
    </div>
  `;
}

// ============================================================
// CARD DE LIMITE
// ============================================================

function criarCardLimite(
    caixa: CaixaLimitItem,
    content: HTMLElement,
): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3 relative';

    const iniciais = caixa.name.charAt(0).toUpperCase();

    const semLimite = caixa.limiteHoje === 0;
    const esgotado = !semLimite && caixa.emitidosHoje >= caixa.limiteHoje;

    const pct = semLimite ? 0 : caixa.emitidosHoje / caixa.limiteHoje;
    const critico = pct >= 0.9;

    if (esgotado) {
        const badge = document.createElement('span');
        badge.className =
            'absolute top-3 right-3 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-erro-500/15 text-erro-500 border border-erro-500/40';
        badge.textContent = '🔒 Esgotado';
        card.appendChild(badge);
    } else if (critico) {
        const badge = document.createElement('span');
        badge.className =
            'absolute top-3 right-3 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-erro-500/15 text-erro-500 border border-erro-500/30 animate-pulse';
        badge.textContent = '⚠ Crítico';
        card.appendChild(badge);
    }

    const topo = document.createElement('div');
    topo.className = 'flex items-center gap-3';
    topo.innerHTML = `
    <div class="w-12 h-12 rounded-full flex items-center justify-center bg-arena-800 ring-1 ring-arena-700 flex-shrink-0">
      <span class="text-lg font-black text-arena-500">${iniciais}</span>
    </div>
    <div class="flex flex-col min-w-0 flex-1 pr-16">
      <span class="font-bold text-arena-100 truncate">${caixa.name}</span>
      <span class="text-xs text-arena-500 truncate">${caixa.email}</span>
    </div>
  `;
    card.appendChild(topo);

    const sep = document.createElement('div');
    sep.className = 'border-t border-arena-800';
    card.appendChild(sep);

    if (semLimite) {
        const aviso = document.createElement('div');
        aviso.className = 'flex flex-col gap-2 py-2';
        aviso.innerHTML = `
      <span class="text-xs text-arena-500 uppercase tracking-wider">Limite do dia</span>
      <span class="text-sm text-arena-500 italic">Nenhum limite definido</span>
      <span class="text-xs text-arena-500">Este caixa não pode emitir votos hoje.</span>
    `;
        card.appendChild(aviso);
    } else {
        const bloco = document.createElement('div');
        bloco.className = 'flex flex-col gap-2';
        bloco.innerHTML = `
      <div class="flex items-baseline justify-between">
        <span class="text-xs text-arena-500 uppercase tracking-wider">Limite do dia</span>
        <span class="text-xl font-black text-arena-100">${formatNumber(caixa.limiteHoje)}</span>
      </div>
    `;

        const barraWrapper = document.createElement('div');
        barraWrapper.className = 'flex items-center gap-2';
        const pctVisual = Math.min(pct * 100, 100);
        const corBarra = corDaBarra(pct);

        barraWrapper.innerHTML = `
      <div class="flex-1 h-2 rounded-full bg-arena-800 overflow-hidden">
        <div class="h-full rounded-full ${corBarra} transition-all duration-500" style="width: ${pctVisual}%"></div>
      </div>
      <span class="text-xs font-semibold text-arena-500 w-10 text-right">${Math.round(pct * 100)}%</span>
    `;
        bloco.appendChild(barraWrapper);

        const info = document.createElement('div');
        info.className = 'flex flex-col gap-1 mt-1';
        info.innerHTML = `
      <div class="flex items-baseline justify-between text-sm">
        <span class="text-arena-500">Emitidos hoje</span>
        <span class="font-semibold text-arena-100">${formatNumber(caixa.emitidosHoje)}</span>
      </div>
      <div class="flex items-baseline justify-between text-sm">
        <span class="text-arena-500">Saldo disponível</span>
        <span class="font-bold ${caixa.saldoDisponivel > 0 ? 'text-sucesso-500' : 'text-erro-500'}">${formatNumber(caixa.saldoDisponivel)}</span>
      </div>
    `;
        bloco.appendChild(info);

        card.appendChild(bloco);
    }

    const btnAlterar = document.createElement('button');
    btnAlterar.type = 'button';

    if (esgotado) {
        btnAlterar.className =
            'w-full py-2 mt-2 rounded-lg bg-trofeu-500 hover:bg-trofeu-600 text-white text-xs font-bold transition active:scale-[0.98] flex items-center justify-center gap-1.5';
        btnAlterar.innerHTML = '<span>⬆️</span><span>Aumentar limite</span>';
        btnAlterar.title = 'Este caixa esgotou o limite, mas você pode aumentar agora';
    } else if (semLimite) {
        btnAlterar.className =
            'w-full py-2 mt-2 rounded-lg bg-sucesso-500 hover:bg-emerald-600 text-white text-xs font-bold transition active:scale-[0.98] flex items-center justify-center gap-1.5';
        btnAlterar.innerHTML = '<span>➕</span><span>Definir limite</span>';
    } else {
        btnAlterar.className =
            'w-full py-2 mt-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition active:scale-[0.98] flex items-center justify-center gap-1.5';
        btnAlterar.innerHTML = '<span>✏️</span><span>Alterar limite</span>';
    }

    btnAlterar.addEventListener('click', () =>
        abrirModalAlterar(caixa, () => carregarLimites(content)),
    );
    card.appendChild(btnAlterar);

    return card;
}

// ============================================================
// HELPERS DE COR
// ============================================================

function corDaBarra(pct: number): string {
    if (pct >= 0.9) return 'bg-erro-500';
    if (pct >= 0.7) return 'bg-trofeu-500';
    return 'bg-sucesso-500';
}

// ============================================================
// HELPERS DE DATA
// ============================================================

function formatarDataBR(iso: string): string {
    if (!iso) return '—';
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
}

// ============================================================
// MODAL: ALTERAR LIMITE (exportado — usado pelo Dashboard também)
// ============================================================

export function abrirModalAlterar(
    caixa: CaixaLimitItem,
    onSucesso?: () => void,
): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const info = document.createElement('div');
    info.className =
        'p-3 rounded-xl bg-arena-800/50 border border-arena-800 flex flex-col gap-0.5';
    info.innerHTML = `
    <span class="text-xs text-arena-500 uppercase tracking-wider">Caixa</span>
    <span class="text-sm font-semibold text-arena-100">${caixa.name}</span>
    <span class="text-xs text-arena-500">${caixa.email}</span>
    <span class="text-xs text-arena-500 mt-1">📅 ${formatarDataBR(dataAtual)}</span>
  `;
    conteudo.appendChild(info);

    const jaEsgotou =
        caixa.limiteHoje > 0 && caixa.emitidosHoje >= caixa.limiteHoje;
    if (jaEsgotou) {
        const alerta = document.createElement('div');
        alerta.className =
            'flex items-start gap-2 p-3 rounded-xl bg-trofeu-500/10 border border-trofeu-500/30';
        alerta.innerHTML = `
      <span class="text-base leading-none mt-0.5">⬆️</span>
      <p class="text-xs text-arena-100 leading-relaxed">
        <span class="text-trofeu-500 font-bold">Este caixa já esgotou o limite do dia.</span>
        <span class="text-arena-400"> Aumentar aqui libera mais emissões imediatamente.</span>
      </p>
    `;
        conteudo.appendChild(alerta);
    }

    const inputLimite = Input({
        label: 'Novo limite de votos',
        type: 'number',
        placeholder: 'Ex: 1000',
        value: caixa.limiteHoje > 0 ? String(caixa.limiteHoje) : '',
        required: true,
    });
    conteudo.appendChild(inputLimite.element);

    const atalhos = document.createElement('div');
    atalhos.className = 'flex flex-wrap gap-2';
    const valoresRapidos = [500, 1000, 2000, 5000];

    valoresRapidos.forEach((v) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className =
            'px-3 py-1.5 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-500 hover:text-arena-100 text-xs font-semibold transition';
        chip.textContent = formatNumber(v);
        chip.addEventListener('click', () => {
            inputLimite.setValue(String(v));
            inputLimite.clearError();
        });
        atalhos.appendChild(chip);
    });
    conteudo.appendChild(atalhos);

    const aviso = document.createElement('div');
    aviso.className =
        'flex items-start gap-2 p-3 rounded-xl bg-arena-800/40 border border-arena-800';
    aviso.innerHTML = `
    <span class="text-base leading-none mt-0.5">ⓘ</span>
    <p class="text-xs leading-relaxed">
      <span class="text-arena-100">Esse valor define quantos votos este caixa pode emitir no dia selecionado.</span>
      <span class="text-erro-500 font-semibold"> Não acumula pra amanhã.</span>
    </p>
  `;
    conteudo.appendChild(aviso);

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Alterar limite', content: conteudo });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition text-sm';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnSalvar = document.createElement('button');
    btnSalvar.type = 'button';
    btnSalvar.className =
        'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition text-sm active:scale-[0.98]';
    btnSalvar.textContent = 'Salvar';

    btnSalvar.addEventListener('click', async () => {
        inputLimite.clearError();

        const valorStr = inputLimite.getValue().trim();
        const valor = Number(valorStr);

        if (!valorStr || isNaN(valor) || valor < 0) {
            inputLimite.setError('Informe um número válido');
            return;
        }

        const logado = session.getUser();
        if (!logado) {
            showToast({ message: 'Sessão expirada.', type: 'error' });
            return;
        }

        btnSalvar.disabled = true;
        btnSalvar.textContent = 'A guardar...';

        try {
            await api.definirLimite({
                userId: caixa.userId,
                maxVotesAllowed: valor,
                adminUserId: logado.id,
            });
            modal.close();
            showToast({ message: 'Limite atualizado.', type: 'success' });
            if (onSucesso) onSucesso();
        } catch (err) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Salvar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao guardar limite.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnSalvar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}