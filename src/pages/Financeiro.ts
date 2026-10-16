// ============================================================
// PÁGINA: Financeiro
// ------------------------------------------------------------
// Abas: Relatório | Comissão | Preço
// Admin      → vê tudo + altera preço + simula
// Plataforma → vê tudo + altera preço + simula + FECHA CICLO
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { showToast } from '../components/Toast';
import { confirmarAcao } from '../components/confirmDialog';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';
import type {
    ComissaoAcumulados,
    CicloComissao,
    HistoricoCiclo,
} from '../lib/type';
import type { FinanceReport, EventListItem, UserListItem } from '../lib/type';
import { formatKz, formatNumber } from '../lib/format';
// ============================================================
// ESTADO
// ============================================================

type AbaAtiva = 'relatorio' | 'comissao' | 'preco';

let abaAtiva: AbaAtiva = 'relatorio';
let contentRef: HTMLElement | null = null;
let tabContentRef: HTMLElement | null = null;

// ============================================================
// PÁGINA
// ============================================================

export async function FinanceiroPage(): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    abaAtiva = 'comissao';
    contentRef = null;
    tabContentRef = null;

    const content = document.createElement('div');
    const layout = AdminLayout({ activeRoute: '/financeiro', content });
    app.appendChild(layout);

    montarEstrutura(content);
    await trocarAba('comissao');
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
    <h1 class="text-2xl font-bold text-arena-100">Financeiro</h1>
    <p class="text-sm text-arena-400 mt-1">Relatórios, comissões e precificação</p>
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
        { valor: 'relatorio', label: 'Relatório', icon: '📊' },
        { valor: 'comissao', label: 'Comissão', icon: '💼' },
        { valor: 'preco', label: 'Configurações', icon: '⚙️' },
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
    if (!contentRef || !tabContentRef) return;

    const tabsWrapper = contentRef.querySelector('.px-6.pb-0') as HTMLElement | null;
    if (tabsWrapper) tabsWrapper.replaceWith(criarTabs());

    tabContentRef.innerHTML = '';

    if (aba === 'preco') await montarAbaPreco();
    else if (aba === 'comissao') await montarAbaComissao();
    else await montarAbaRelatorio();
}

function montarPlaceholder(icon: string, titulo: string, desc: string): void {
    if (!tabContentRef) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'px-6 py-12';
    wrapper.appendChild(EmptyState({ icon, title: titulo, description: desc }));
    tabContentRef.appendChild(wrapper);
}

// ============================================================
// ABA: COMISSÃO
// ============================================================

async function montarAbaComissao(): Promise<void> {
    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';
    tabContentRef.appendChild(LoadingState('A carregar comissões...'));

    try {
        const [acumulados, cicloAtual, historico] = await Promise.all([
            api.getComissaoAcumulados(),
            api.getCicloAtual(),
            api.getHistoricoCiclos(12),
        ]);

        tabContentRef.innerHTML = '';

        const wrapper = document.createElement('div');
        wrapper.className = 'px-6 py-4 flex flex-col gap-4';

        wrapper.appendChild(criarAcumulados(acumulados));
        wrapper.appendChild(criarCicloAtual(cicloAtual, tabContentRef!));
        wrapper.appendChild(criarHistorico(historico));

        tabContentRef.appendChild(wrapper);
    } catch (err) {
        tabContentRef.innerHTML = '';
        tabContentRef.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar comissões',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => montarAbaComissao(),
            }),
        );
    }
}

// ─── Acumulados (3 KPIs) ───
function criarAcumulados(a: ComissaoAcumulados): HTMLElement {
    const bloco = document.createElement('div');
    bloco.className = 'grid grid-cols-1 md:grid-cols-3 gap-3';

    bloco.innerHTML = `
    <div class="p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-1.5">
      <span class="text-xl">💰</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">Bruto (total vendido)</span>
      <span class="text-2xl font-black text-arena-100 truncate">${formatKz(a.totalBruto)}</span>
      <span class="text-[10px] text-arena-400">Histórico completo</span>
    </div>

    <div class="p-4 rounded-2xl bg-arena-900 border border-trofeu-500/40 flex flex-col gap-1.5">
      <span class="text-xl">🏛️</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">Plataforma (${a.percentualAtual}%)</span>
      <span class="text-2xl font-black text-trofeu-500 truncate">${formatKz(a.totalPlataforma)}</span>
      <span class="text-[10px] text-arena-400">Pago: ${formatKz(a.totalPago)} · Pendente: ${formatKz(a.totalPendente)}</span>
    </div>

    <div class="p-4 rounded-2xl bg-arena-900 border border-sucesso-500/40 flex flex-col gap-1.5">
      <span class="text-xl">⚔️</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">Liga (fica com)</span>
      <span class="text-2xl font-black text-sucesso-500 truncate">${formatKz(a.totalLiga)}</span>
      <span class="text-[10px] text-arena-400">Bruto − Plataforma</span>
    </div>
  `;

    return bloco;
}

// ─── Ciclo atual ───
function criarCicloAtual(ciclo: CicloComissao, content: HTMLElement): HTMLElement {
    const card = document.createElement('div');
    card.className = 'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-4';

    const dataIni = new Date(ciclo.dataInicio).toLocaleDateString('pt-BR');
    const dataFim = new Date(ciclo.dataFim).toLocaleDateString('pt-BR');

    card.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div class="flex flex-col gap-1">
        <span class="text-[10px] text-trofeu-500 uppercase tracking-wider font-bold">● Ciclo em curso</span>
        <span class="text-sm font-semibold text-arena-100">${dataIni} → ${dataFim}</span>
        <span class="text-xs text-arena-400">${ciclo.totalTokens} tokens · ${ciclo.totalVotos.toLocaleString('pt-BR')} votos</span>
      </div>
      <div class="text-right">
        <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">Comissão devida</span>
        <div class="text-2xl font-black text-trofeu-500 tabular-nums">${formatKz(ciclo.valorComissao)}</div>
        <span class="text-[10px] text-arena-400">${ciclo.percentualAtual}% de ${formatKz(ciclo.totalVendido)}</span>
      </div>
    </div>
  `;

    // ─── Botões ───
    const botoes = document.createElement('div');
    botoes.className = 'flex flex-col sm:flex-row gap-2 pt-3 border-t border-arena-800';

    const btnSimular = document.createElement('button');
    btnSimular.type = 'button';
    btnSimular.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-bold transition active:scale-[0.98]';
    btnSimular.textContent = '📅 Simular até uma data';
    btnSimular.addEventListener('click', () => abrirModalSimular(ciclo, content));
    botoes.appendChild(btnSimular);

    // Botão fechar ciclo — só Plataforma
    // Botão fechar ciclo — só Plataforma
    const isPlataforma = session.getUser()?.role === 'Plataforma';
    if (isPlataforma) {
        // Verifica se o ciclo já começou (dataInicio <= hoje)
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const dataInicio = new Date(ciclo.dataInicio);
        dataInicio.setHours(0, 0, 0, 0);
        const cicloComecou = dataInicio <= hoje;

        const btnFechar = document.createElement('button');
        btnFechar.type = 'button';

        if (cicloComecou) {
            btnFechar.className =
                'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-bold transition active:scale-[0.98]';
            btnFechar.textContent = '✓ Marcar como pago';
            btnFechar.addEventListener('click', () => confirmarFecharCiclo(ciclo, content));
        } else {
            // Ciclo ainda não começou — botão desabilitado com aviso
            btnFechar.className =
                'flex-1 py-2 rounded-lg bg-arena-800 text-arena-400 text-xs font-bold cursor-not-allowed';
            btnFechar.textContent = '⏳ Aguardando novo ciclo';
            btnFechar.disabled = true;
            btnFechar.title = `O novo ciclo começa em ${dataInicio.toLocaleDateString('pt-BR')}`;
        }

        botoes.appendChild(btnFechar);
    }

    card.appendChild(botoes);
    return card;
}

// ─── Histórico ───
function criarHistorico(historico: HistoricoCiclo[]): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'rounded-2xl bg-arena-900 border border-arena-800 overflow-hidden';

    const header = document.createElement('div');
    header.className = 'px-5 py-3 border-b border-arena-800 flex items-center justify-between';
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Histórico de pagamentos</span>
    <span class="text-[10px] text-arena-400">${historico.length} ciclo(s)</span>
  `;
    wrapper.appendChild(header);

    if (historico.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'px-5 py-6 text-xs text-arena-400 italic text-center';
        vazio.textContent = 'Nenhum ciclo fechado ainda.';
        wrapper.appendChild(vazio);
        return wrapper;
    }

    const tabela = document.createElement('table');
    tabela.className = 'w-full text-sm';
    tabela.innerHTML = `
    <thead class="bg-arena-800/50 border-b border-arena-800">
      <tr>
        <th class="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-arena-300">Período</th>
        <th class="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-arena-300">Vendido</th>
        <th class="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-arena-300">%</th>
        <th class="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-arena-300">Comissão</th>
        <th class="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-arena-300">Pago em</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

    const tbody = tabela.querySelector('tbody')!;

    historico.forEach((h) => {
        const ini = new Date(h.dataInicio).toLocaleDateString('pt-BR');
        const fim = new Date(h.dataFim).toLocaleDateString('pt-BR');
        const paid = h.paidAt
            ? new Date(h.paidAt).toLocaleDateString('pt-BR')
            : '—';

        const tr = document.createElement('tr');
        tr.className = 'border-b border-arena-800/50 last:border-0';
        tr.innerHTML = `
      <td class="px-4 py-2.5 text-xs text-arena-100">${ini} → ${fim}</td>
      <td class="px-4 py-2.5 text-right text-xs tabular-nums text-arena-100">${formatKz(h.totalVendido)}</td>
      <td class="px-4 py-2.5 text-right text-xs tabular-nums text-arena-300">${h.percentual}%</td>
      <td class="px-4 py-2.5 text-right text-xs tabular-nums font-bold text-trofeu-500">${formatKz(h.valorComissao)}</td>
      <td class="px-4 py-2.5 text-right text-xs text-arena-400">${paid}</td>
    `;
        tbody.appendChild(tr);
    });

    wrapper.appendChild(tabela);
    return wrapper;
}

// ============================================================
// MODAL: SIMULAR
// ============================================================

function abrirModalSimular(ciclo: CicloComissao, content: HTMLElement): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const info = document.createElement('div');
    info.className =
        'p-3 rounded-xl bg-arena-800/50 border border-arena-800 flex flex-col gap-0.5';
    const dataIni = new Date(ciclo.dataInicio).toLocaleDateString('pt-BR');
    info.innerHTML = `
    <span class="text-xs text-arena-300 uppercase tracking-wider">Ciclo atual começou em</span>
    <span class="text-sm font-semibold text-arena-100">${dataIni}</span>
  `;
    conteudo.appendChild(info);

    const inputData = Input({
        label: 'Simular até',
        type: 'date',
        value: new Date().toISOString().slice(0, 10),
        required: true,
    });
    conteudo.appendChild(inputData.element);

    const resultado = document.createElement('div');
    resultado.className = 'hidden';
    conteudo.appendChild(resultado);

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Simular comissão', content: conteudo });

    const btnFechar = document.createElement('button');
    btnFechar.type = 'button';
    btnFechar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition text-sm';
    btnFechar.textContent = 'Fechar';
    btnFechar.addEventListener('click', () => modal.close());

    const btnSimular = document.createElement('button');
    btnSimular.type = 'button';
    btnSimular.className =
        'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition text-sm active:scale-[0.98]';
    btnSimular.textContent = 'Simular';

    btnSimular.addEventListener('click', async () => {
        const data = inputData.getValue().trim();
        if (!data) {
            inputData.setError('Informe uma data');
            return;
        }

        btnSimular.disabled = true;
        btnSimular.textContent = 'A simular...';

        try {
            const sim = await api.simularCiclo(data);
            resultado.classList.remove('hidden');
            resultado.className = 'p-4 rounded-xl bg-arena-800/50 border border-trofeu-500/40 flex flex-col gap-1.5';
            resultado.innerHTML = `
        <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">Resultado da simulação</span>
        <div class="flex items-baseline justify-between text-xs">
          <span class="text-arena-400">Vendido</span>
          <span class="text-arena-100 font-bold">${formatKz(sim.totalVendido)}</span>
        </div>
        <div class="flex items-baseline justify-between text-xs">
          <span class="text-arena-400">${sim.totalTokens} tokens · ${sim.totalVotos.toLocaleString('pt-BR')} votos</span>
        </div>
        <div class="flex items-baseline justify-between border-t border-arena-800 pt-2 mt-1">
          <span class="text-arena-300 text-xs">Comissão (${sim.percentualAtual}%)</span>
          <span class="text-lg font-black text-trofeu-500">${formatKz(sim.valorComissao)}</span>
        </div>
      `;
            btnSimular.disabled = false;
            btnSimular.textContent = 'Simular novamente';
        } catch (err) {
            btnSimular.disabled = false;
            btnSimular.textContent = 'Simular';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro na simulação',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnFechar);
    botoes.appendChild(btnSimular);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

// ============================================================
// FECHAR CICLO
// ============================================================

function confirmarFecharCiclo(ciclo: CicloComissao, content: HTMLElement): void {
    const hoje = new Date().toISOString().slice(0, 10);

    confirmarAcao({
        titulo: 'Marcar ciclo como pago',
        mensagem:
            `Fechar o ciclo atual e registrar o pagamento de ${formatKz(ciclo.valorComissao)}?\n\n` +
            `O novo ciclo começará automaticamente amanhã. Esta ação não pode ser desfeita.`,
        confirmarLabel: 'Marcar como pago',
        variante: 'danger',
        onConfirmar: async () => {
            await api.fecharCiclo(hoje);
        },
        onSucesso: () => {
            showToast({ message: 'Ciclo fechado com sucesso!', type: 'success' });
            montarAbaComissao();
        },
    });
}

// ============================================================
// ABA: PREÇO (mantida)
// ============================================================

async function montarAbaPreco(): Promise<void> {
    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';
    tabContentRef.appendChild(LoadingState('A carregar configurações...'));

    try {
        const [pricing, acumulados] = await Promise.all([
            api.getPricing(),
            api.getComissaoAcumulados(),
        ]);

        tabContentRef.innerHTML = '';
        const wrapper = document.createElement('div');
        wrapper.className =
            'px-6 py-6 grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-5xl mx-auto';

        wrapper.appendChild(criarBlocoPreco(pricing));
        wrapper.appendChild(criarBlocoComissaoPercent(acumulados.percentualAtual));

        tabContentRef.appendChild(wrapper);
    } catch (err) {
        tabContentRef.innerHTML = '';
        tabContentRef.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar configurações',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => montarAbaPreco(),
            }),
        );
    }
}

// ─── Novo: card de % comissão ───
function criarBlocoComissaoPercent(percentualAtual: number): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-6 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-5 transition-all duration-300 hover:border-arena-600 hover:shadow-xl hover:shadow-arena-950/50 hover:-translate-y-0.5';

    // ── Header ──
    card.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="text-3xl">💼</span>
      <div>
        <h2 class="text-lg font-bold text-arena-100">Comissão da plataforma</h2>
        <p class="text-xs text-arena-300">Percentual retido em cada venda</p>
      </div>
    </div>
    <div class="border-t border-arena-800"></div>
  `;

    // ── Valor atual ──
    const valorBloco = document.createElement('div');
    valorBloco.className = 'flex flex-col items-center gap-1 py-4';
    valorBloco.innerHTML = `
    <span class="text-xs text-arena-300 uppercase tracking-wider font-bold">Percentual atual</span>
    <span class="text-5xl font-black text-trofeu-500 tabular-nums">${percentualAtual}%</span>
    <span class="text-xs text-arena-300 mt-2">Sobre cada venda realizada</span>
  `;
    card.appendChild(valorBloco);

    // ── Botão / Aviso — conforme role ──
    const isPlataforma = session.getUser()?.role === 'Plataforma';

    if (isPlataforma) {
        const btnAlterar = document.createElement('button');
        btnAlterar.type = 'button';
        btnAlterar.className =
            'w-full py-3 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-sm font-bold transition active:scale-[0.98]';
        btnAlterar.textContent = 'Alterar percentual';
        btnAlterar.addEventListener('click', () =>
            abrirModalAlterarComissao(percentualAtual, tabContentRef!),
        );
        card.appendChild(btnAlterar);
    } else {
        const aviso = document.createElement('div');
        aviso.className =
            'flex items-start gap-2 p-3 rounded-xl bg-trofeu-500/5 border border-trofeu-500/20';
        aviso.innerHTML = `
      <span class="text-base leading-none mt-0.5">🔒</span>
      <p class="text-xs text-arena-100 leading-relaxed">
        Apenas a <span class="text-trofeu-500 font-bold">Plataforma</span> pode alterar este percentual.
      </p>
    `;
        card.appendChild(aviso);
    }

    return card;
}

// ─── Modal alterar % ───
function abrirModalAlterarComissao(
    percentualAtual: number,
    content: HTMLElement,
): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const info = document.createElement('div');
    info.className =
        'p-3 rounded-xl bg-arena-800/50 border border-arena-800 flex flex-col gap-0.5';
    info.innerHTML = `
    <span class="text-xs text-arena-300 uppercase tracking-wider">Percentual atual</span>
    <span class="text-lg font-black text-trofeu-500">${percentualAtual}%</span>
  `;
    conteudo.appendChild(info);

    const inputPct = Input({
        label: 'Novo percentual (%)',
        type: 'number',
        placeholder: 'Ex: 5',
        value: String(percentualAtual),
        required: true,
    });
    conteudo.appendChild(inputPct.element);

    // Atalhos rápidos
    const atalhos = document.createElement('div');
    atalhos.className = 'flex flex-wrap gap-2';
    [3, 5, 7, 10, 15, 20].forEach((v) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className =
            'px-3 py-1.5 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-300 hover:text-arena-100 text-xs font-semibold transition';
        chip.textContent = `${v}%`;
        chip.addEventListener('click', () => {
            inputPct.setValue(String(v));
            inputPct.clearError();
        });
        atalhos.appendChild(chip);
    });
    conteudo.appendChild(atalhos);

    // Aviso
    const aviso = document.createElement('div');
    aviso.className =
        'flex items-start gap-2 p-3 rounded-xl bg-arena-800/40 border border-arena-800';
    aviso.innerHTML = `
    <span class="text-base leading-none mt-0.5">⚠️</span>
    <p class="text-xs leading-relaxed">
      <span class="text-arena-100">A % só vale pra cálculos futuros.</span>
      <span class="text-arena-400"> Ciclos já fechados mantêm a % do fechamento.</span>
    </p>
  `;
    conteudo.appendChild(aviso);

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Alterar comissão', content: conteudo });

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
        inputPct.clearError();
        const valorStr = inputPct.getValue().trim();
        const valor = Number(valorStr);

        if (!valorStr || isNaN(valor) || valor <= 0 || valor >= 100) {
            inputPct.setError('Entre 1 e 99');
            return;
        }
        if (valor === percentualAtual) {
            inputPct.setError('Igual ao atual');
            return;
        }

        btnSalvar.disabled = true;
        btnSalvar.textContent = 'A guardar...';

        try {
            await api.atualizarComissao(valor);
            modal.close();
            showToast({ message: 'Comissão atualizada!', type: 'success' });
            await montarAbaPreco();
        } catch (err) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Salvar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao guardar.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnSalvar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

function criarBlocoPreco(pricing: {
    unitPricePerVote: number;
    updatedAt: string;
}): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-6 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-5 transition-all duration-300 hover:border-arena-600 hover:shadow-xl hover:shadow-arena-950/50 hover:-translate-y-0.5';

    // ── Header ──
    card.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="text-3xl">🏷️</span>
      <div>
        <h2 class="text-lg font-bold text-arena-100">Preço unitário do voto</h2>
        <p class="text-xs text-arena-300">Valor cobrado por voto vendido</p>
      </div>
    </div>
    <div class="border-t border-arena-800"></div>
  `;

    // ── Valor atual ──
    const valorBloco = document.createElement('div');
    valorBloco.className = 'flex flex-col items-center gap-1 py-4';
    const dataFmt = new Date(pricing.updatedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
    valorBloco.innerHTML = `
    <span class="text-xs text-arena-300 uppercase tracking-wider font-bold">Preço atual</span>
    <span class="text-5xl font-black text-trofeu-500 tabular-nums">${formatKz(pricing.unitPricePerVote)}</span>
    <span class="text-xs text-arena-300 mt-2">Atualizado em ${dataFmt}</span>
  `;
    card.appendChild(valorBloco);

    // ── Botão ──
    const btnAlterar = document.createElement('button');
    btnAlterar.type = 'button';
    btnAlterar.className =
        'w-full py-3 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-sm font-bold transition active:scale-[0.98]';
    btnAlterar.textContent = 'Alterar preço';
    btnAlterar.addEventListener('click', () =>
        abrirModalAlterarPreco(pricing, tabContentRef!),
    );
    card.appendChild(btnAlterar);

    // ── Aviso ──
    const aviso = document.createElement('div');
    aviso.className =
        'flex items-start gap-2 p-3 rounded-xl bg-arena-800/40 border border-arena-800';
    aviso.innerHTML = `
    <span class="text-base leading-none mt-0.5">ⓘ</span>
    <p class="text-xs leading-relaxed">
      <span class="text-arena-100">O novo preço vale só para as próximas emissões.</span>
      <span class="text-arena-300"> Tokens já emitidos mantêm o preço antigo.</span>
    </p>
  `;
    card.appendChild(aviso);

    return card;
}

function abrirModalAlterarPreco(
    pricing: { unitPricePerVote: number; updatedAt: string },
    content: HTMLElement,
): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const info = document.createElement('div');
    info.className =
        'p-3 rounded-xl bg-arena-800/50 border border-arena-800 flex flex-col gap-0.5';
    info.innerHTML = `
    <span class="text-xs text-arena-300 uppercase tracking-wider">Preço atual</span>
    <span class="text-lg font-black text-trofeu-500">${formatKz(pricing.unitPricePerVote)}</span>
  `;
    conteudo.appendChild(info);

    const inputPreco = Input({
        label: 'Novo preço por voto (Kz)',
        type: 'number',
        placeholder: 'Ex: 80',
        value: String(pricing.unitPricePerVote),
        required: true,
    });
    conteudo.appendChild(inputPreco.element);

    const atalhos = document.createElement('div');
    atalhos.className = 'flex flex-wrap gap-2';
    [50, 80, 100, 150, 200].forEach((v) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className =
            'px-3 py-1.5 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-300 hover:text-arena-100 text-xs font-semibold transition';
        chip.textContent = `${v} Kz`;
        chip.addEventListener('click', () => {
            inputPreco.setValue(String(v));
            inputPreco.clearError();
        });
        atalhos.appendChild(chip);
    });
    conteudo.appendChild(atalhos);

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Alterar preço do voto', content: conteudo });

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
        inputPreco.clearError();
        const valorStr = inputPreco.getValue().trim();
        const valor = Number(valorStr);

        if (!valorStr || isNaN(valor) || valor <= 0) {
            inputPreco.setError('Informe um valor maior que zero');
            return;
        }
        if (valor === pricing.unitPricePerVote) {
            inputPreco.setError('O valor é igual ao atual');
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
            await api.atualizarPricing(valor, logado.id);
            modal.close();
            showToast({ message: 'Preço atualizado!', type: 'success' });
            await montarAbaPreco();
        } catch (err) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Salvar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao guardar.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnSalvar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}


// ============================================================
// ABA: RELATÓRIO
// ============================================================

type PeriodoAtivo = 'day' | 'week' | 'month' | 'year' | 'custom';

let periodoAtual: PeriodoAtivo = 'month';
let customStart = '';
let customEnd = '';
let caixaFiltro = '';
let eventoFiltro = '';
let eventosCache: EventListItem[] = [];
let caixasCache: UserListItem[] = [];

async function montarAbaRelatorio(): Promise<void> {
    if (!tabContentRef) return;
    tabContentRef.innerHTML = '';
    tabContentRef.appendChild(LoadingState('A carregar relatório...'));

    try {
        // Carrega cache de eventos e caixas (1x por sessão)
        if (eventosCache.length === 0) {
            const [eventos, usuarios] = await Promise.all([
                api.getEventos().catch(() => [] as EventListItem[]),
                api.getUsuarios('Caixa').catch(() => [] as UserListItem[]),
            ]);
            eventosCache = eventos;
            caixasCache = usuarios;
        }

        await carregarRelatorio();
    } catch (err) {
        tabContentRef.innerHTML = '';
        tabContentRef.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar relatório',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => montarAbaRelatorio(),
            }),
        );
    }
}

async function carregarRelatorio(): Promise<void> {
    if (!tabContentRef) return;

    // Monta filtros se ainda não existem
    let filtrosBar = tabContentRef.querySelector('#filtros-relatorio') as HTMLElement | null;
    let conteudoRel = tabContentRef.querySelector('#relatorio-conteudo') as HTMLElement | null;

    if (!filtrosBar) {
        tabContentRef.innerHTML = '';
        filtrosBar = document.createElement('div');
        filtrosBar.id = 'filtros-relatorio';
        filtrosBar.className = 'px-6 py-4 flex flex-col gap-3';
        tabContentRef.appendChild(filtrosBar);

        conteudoRel = document.createElement('div');
        conteudoRel.id = 'relatorio-conteudo';
        conteudoRel.className = 'px-6 pb-6';
        tabContentRef.appendChild(conteudoRel);
    }

    // Renderiza filtros
    filtrosBar.innerHTML = '';
    filtrosBar.appendChild(criarFiltros());

    if (!conteudoRel) return;
    conteudoRel.innerHTML = '';
    conteudoRel.appendChild(LoadingState('A calcular...'));

    try {
        const params: Parameters<typeof api.getFinanceReport>[0] = {};

        if (periodoAtual === 'custom') {
            if (!customStart || !customEnd) {
                conteudoRel.innerHTML = '';
                conteudoRel.appendChild(
                    EmptyState({
                        icon: '📅',
                        title: 'Escolha um período',
                        description: 'Selecione data inicial e final pra ver o relatório.',
                    }),
                );
                return;
            }
            params.start = customStart;
            params.end = customEnd;
        } else {
            params.period = periodoAtual;
        }

        if (caixaFiltro) params.userId = caixaFiltro;
        if (eventoFiltro) params.eventId = eventoFiltro;

        const report = await api.getFinanceReport(params);
        conteudoRel.innerHTML = '';
        conteudoRel.appendChild(criarConteudoRelatorio(report));
    } catch (err) {
        conteudoRel.innerHTML = '';
        conteudoRel.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao calcular',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
            }),
        );
    }
}

function criarFiltros(): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col gap-3';

    // ── Linha 1: Período (pills) ──
    const pillsPeriodo = document.createElement('div');
    pillsPeriodo.className = 'flex flex-wrap gap-2 items-center';

    const labelP = document.createElement('span');
    labelP.className = 'text-[10px] text-arena-300 uppercase tracking-wider font-bold mr-1';
    labelP.textContent = 'Período:';
    pillsPeriodo.appendChild(labelP);

    const opcoesPeriodo: { label: string; valor: PeriodoAtivo }[] = [
        { label: 'Dia', valor: 'day' },
        { label: 'Semana', valor: 'week' },
        { label: 'Mês', valor: 'month' },
        { label: 'Ano', valor: 'year' },
        { label: 'Custom', valor: 'custom' },
    ];

    opcoesPeriodo.forEach((op) => {
        const ativo = periodoAtual === op.valor;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'px-3 py-1.5 rounded-lg text-[11px] font-semibold transition',
            ativo
                ? 'bg-sangue-500 text-white'
                : 'bg-arena-900 text-arena-300 hover:bg-arena-800 hover:text-arena-100 border border-arena-800',
        ].join(' ');
        btn.textContent = op.label;
        btn.addEventListener('click', async () => {
            if (periodoAtual === op.valor) return;
            periodoAtual = op.valor;
            await carregarRelatorio();
        });
        pillsPeriodo.appendChild(btn);
    });

    wrapper.appendChild(pillsPeriodo);

    // ── Linha 2: Custom dates (só aparece se custom) ──
    if (periodoAtual === 'custom') {
        const linhaCustom = document.createElement('div');
        linhaCustom.className = 'flex flex-wrap gap-2 items-center';

        const inputStart = document.createElement('input');
        inputStart.type = 'date';
        inputStart.value = customStart;
        inputStart.className =
            'px-3 py-2 rounded-lg bg-arena-900 border border-arena-800 text-arena-100 text-xs focus:outline-none focus:border-sangue-500 transition';
        inputStart.addEventListener('change', () => {
            customStart = inputStart.value;
            carregarRelatorio();
        });

        const inputEnd = document.createElement('input');
        inputEnd.type = 'date';
        inputEnd.value = customEnd;
        inputEnd.className =
            'px-3 py-2 rounded-lg bg-arena-900 border border-arena-800 text-arena-100 text-xs focus:outline-none focus:border-sangue-500 transition';
        inputEnd.addEventListener('change', () => {
            customEnd = inputEnd.value;
            carregarRelatorio();
        });

        const labelAte = document.createElement('span');
        labelAte.className = 'text-xs text-arena-400';
        labelAte.textContent = 'até';

        linhaCustom.appendChild(inputStart);
        linhaCustom.appendChild(labelAte);
        linhaCustom.appendChild(inputEnd);

        wrapper.appendChild(linhaCustom);
    }

    // ── Linha 3: Caixa + Evento (dropdowns) ──
    const linhaDropdowns = document.createElement('div');
    linhaDropdowns.className = 'flex flex-wrap gap-2';

    // Caixa
    const selectCaixa = document.createElement('select');
    selectCaixa.className =
        'flex-1 sm:max-w-xs px-3 py-2 rounded-lg bg-arena-900 border border-arena-800 text-arena-100 text-xs focus:outline-none focus:border-sangue-500 cursor-pointer';
    selectCaixa.innerHTML = '<option value="">Todos os caixas</option>';
    caixasCache.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        if (c.id === caixaFiltro) opt.selected = true;
        selectCaixa.appendChild(opt);
    });
    selectCaixa.addEventListener('change', () => {
        caixaFiltro = selectCaixa.value;
        carregarRelatorio();
    });
    linhaDropdowns.appendChild(selectCaixa);

    // Evento
    const selectEvento = document.createElement('select');
    selectEvento.className =
        'flex-1 sm:max-w-xs px-3 py-2 rounded-lg bg-arena-900 border border-arena-800 text-arena-100 text-xs focus:outline-none focus:border-sangue-500 cursor-pointer';
    selectEvento.innerHTML = '<option value="">Todos os eventos</option>';
    eventosCache.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = e.name;
        if (e.id === eventoFiltro) opt.selected = true;
        selectEvento.appendChild(opt);
    });
    selectEvento.addEventListener('change', () => {
        eventoFiltro = selectEvento.value;
        carregarRelatorio();
    });
    linhaDropdowns.appendChild(selectEvento);

    wrapper.appendChild(linhaDropdowns);

    return wrapper;
}

function criarConteudoRelatorio(report: FinanceReport): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col gap-4';

    // ── Botão Exportar CSV (topo direito) ──
    const topoAcoes = document.createElement('div');
    topoAcoes.className = 'flex justify-end';
    const btnExportar = document.createElement('button');
    btnExportar.type = 'button';
    btnExportar.className =
        'px-3 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-bold transition active:scale-[0.98] flex items-center gap-1.5';
    btnExportar.innerHTML = '<span>📥</span><span>Exportar CSV</span>';
    btnExportar.addEventListener('click', () => exportarCSVRelatorio(report));
    topoAcoes.appendChild(btnExportar);
    wrapper.appendChild(topoAcoes);

    // ── KPIs ──
    const t = report.totais;
    const kpis = document.createElement('div');
    kpis.className = 'grid grid-cols-2 lg:grid-cols-4 gap-3';
    kpis.innerHTML = `
    ${kpiCard('💰', 'Vendas', formatKz(t.vendasKz), 'text-trofeu-500')}
    ${kpiCard('🎟️', 'Tokens', formatNumber(t.tokensEmitidos), 'text-arena-100')}
    ${kpiCard('🗳️', 'Votos', formatNumber(t.votosVendidos), 'text-arena-100')}
    ${kpiCard('👥', 'Caixas ativos', formatNumber(t.caixasAtivos), 'text-sucesso-500')}
  `;
    wrapper.appendChild(kpis);

    // ── Insights automáticos ──
    const insights = criarInsights(report);
    if (insights) wrapper.appendChild(insights);

    // ── Gráfico por dia ──
    if (report.porDia.length > 0) {
        wrapper.appendChild(criarGraficoPorDia(report.porDia));
    }

    // ── Grid: Top caixas + Top eventos ──
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4';
    grid.appendChild(criarTopLista('Top caixas', report.porCaixa, 'caixa'));
    grid.appendChild(criarTopLista('Top eventos', report.porEvento, 'evento'));
    wrapper.appendChild(grid);

    return wrapper;
}

function kpiCard(icon: string, label: string, valor: string, cor: string): string {
    return `
    <div class="p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-1.5">
      <span class="text-xl">${icon}</span>
      <span class="text-[10px] text-arena-300 uppercase tracking-wider font-bold">${label}</span>
      <span class="text-2xl font-black ${cor} truncate">${valor}</span>
    </div>
  `;
}

// ─── Gráfico de barras verticais (por dia) ───
function criarGraficoPorDia(porDia: { data: string; vendasKz: number }[]): HTMLElement {
    const card = document.createElement('div');
    card.className = 'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3';

    const header = document.createElement('span');
    header.className = 'text-xs font-bold text-arena-300 uppercase tracking-wider';
    header.textContent = 'Vendas por dia';
    card.appendChild(header);

    // Ordena por data ascendente
    const ordenado = [...porDia].sort(
        (a, b) => new Date(a.data).getTime() - new Date(b.data).getTime(),
    );

    const maiorVenda = Math.max(...ordenado.map((d) => d.vendasKz));

    const chart = document.createElement('div');
    chart.className = 'flex items-end gap-1 h-40 overflow-x-auto pb-1';

    ordenado.forEach((d) => {
        const pct = maiorVenda > 0 ? (d.vendasKz / maiorVenda) * 100 : 0;
        const dia = new Date(d.data).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
        });

        const col = document.createElement('div');
        col.className = 'flex flex-col items-center gap-1 flex-shrink-0 min-w-[40px] group';
        col.innerHTML = `
      <div class="flex flex-col items-center justify-end h-32 w-full">
        <div class="text-[10px] text-arena-400 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
          ${formatKz(d.vendasKz)}
        </div>
        <div class="w-6 rounded-t bg-sangue-500 hover:bg-sangue-400 transition-all duration-300" style="height: ${Math.max(pct, 2)}%"></div>
      </div>
      <span class="text-[9px] text-arena-400 whitespace-nowrap">${dia}</span>
    `;
        chart.appendChild(col);
    });

    card.appendChild(chart);
    return card;
}

// ─── Top lista (caixas ou eventos) ───
function criarTopLista(
    titulo: string,
    itens: { name: string; vendasKz: number; tokens: number; votos: number }[],
    tipo: 'caixa' | 'evento',
): HTMLElement {
    const card = document.createElement('div');
    card.className = 'p-5 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3';

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between';
    header.innerHTML = `
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">${titulo}</span>
    <span class="text-[10px] text-arena-400">${itens.length}</span>
  `;
    card.appendChild(header);

    const top5 = itens.slice(0, 5);

    if (top5.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'text-xs text-arena-400 italic py-4 text-center';
        vazio.textContent = 'Sem dados no período.';
        card.appendChild(vazio);
        return card;
    }

    const maiorVenda = top5[0].vendasKz;
    const lista = document.createElement('div');
    lista.className = 'flex flex-col gap-2.5';

    top5.forEach((item, i) => {
        const pct = maiorVenda > 0 ? (item.vendasKz / maiorVenda) * 100 : 0;
        const medalha = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}º`;
        const barraCor = i === 0 ? 'bg-trofeu-500' : 'bg-sangue-500';

        const linha = document.createElement('div');
        linha.className = 'flex flex-col gap-1';
        linha.innerHTML = `
      <div class="flex items-center gap-2 text-xs">
        <span class="w-6 text-center">${medalha}</span>
        <span class="font-semibold text-arena-100 truncate flex-1">${item.name}</span>
        <span class="text-arena-400 tabular-nums text-[10px]">${item.tokens} tk</span>
        <span class="font-bold text-trofeu-500 tabular-nums">${formatKz(item.vendasKz)}</span>
      </div>
      <div class="ml-8 h-1.5 rounded-full bg-arena-800 overflow-hidden">
        <div class="h-full rounded-full ${barraCor} transition-all duration-700" style="width: ${pct}%"></div>
      </div>
    `;
        lista.appendChild(linha);
    });

    card.appendChild(lista);

    // Botão drill-down (só pra caixa)
    if (tipo === 'caixa' && top5.length > 0) {
        const aviso = document.createElement('p');
        aviso.className = 'text-[10px] text-arena-500 text-center pt-2 border-t border-arena-800';
        aviso.textContent = '💡 Filtre por um caixa específico no topo pra ver os detalhes dele';
        card.appendChild(aviso);
    }

    return card;
}

// ─── Export CSV ───
function exportarCSVRelatorio(report: FinanceReport): void {
    const ini = new Date(report.periodo.inicio).toLocaleDateString('pt-BR');
    const fim = new Date(report.periodo.fim).toLocaleDateString('pt-BR');

    const headers = ['Tipo', 'Nome', 'Vendas (Kz)', 'Tokens', 'Votos'];
    const linhas: string[][] = [];

    // Totais
    linhas.push([
        'TOTAIS',
        '—',
        String(report.totais.vendasKz),
        String(report.totais.tokensEmitidos),
        String(report.totais.votosVendidos),
    ]);
    linhas.push([]);

    // Por caixa
    linhas.push(['POR CAIXA', '', '', '', '']);
    report.porCaixa.forEach((c) => {
        linhas.push(['Caixa', c.name, String(c.vendasKz), String(c.tokens), String(c.votos)]);
    });
    linhas.push([]);

    // Por evento
    linhas.push(['POR EVENTO', '', '', '', '']);
    report.porEvento.forEach((e) => {
        linhas.push(['Evento', e.name, String(e.vendasKz), String(e.tokens), String(e.votos)]);
    });
    linhas.push([]);

    // Por dia
    linhas.push(['POR DIA', '', '', '', '']);
    report.porDia.forEach((d) => {
        const data = new Date(d.data).toLocaleDateString('pt-BR');
        linhas.push(['Dia', data, String(d.vendasKz), String(d.tokens), String(d.votos)]);
    });

    const escapar = (v: string) => {
        if (v.includes(';') || v.includes('"') || v.includes('\n')) {
            return `"${v.replace(/"/g, '""')}"`;
        }
        return v;
    };

    const SEPARADOR = ';';
    const csv = [
        `Período${SEPARADOR}${ini} → ${fim}`,
        '',
        headers.map(escapar).join(SEPARADOR),
        ...linhas.map((l) => l.map(escapar).join(SEPARADOR)),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const agora = new Date();
    const dataStr = agora.toISOString().slice(0, 19).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `relatorio-financeiro-${dataStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({ message: 'Relatório exportado!', type: 'success' });
}


// ============================================================
// INSIGHTS AUTOMÁTICOS
// ============================================================

function criarInsights(report: FinanceReport): HTMLElement | null {
    const insights: { icon: string; texto: string }[] = [];

    // ── 1. Melhor dia ──
    if (report.porDia.length > 0) {
        const melhorDia = [...report.porDia].sort(
            (a, b) => b.vendasKz - a.vendasKz,
        )[0];
        const dataFmt = new Date(melhorDia.data).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
        });
        const pct =
            report.totais.vendasKz > 0
                ? Math.round((melhorDia.vendasKz / report.totais.vendasKz) * 100)
                : 0;
        insights.push({
            icon: '🔥',
            texto: `Melhor dia: ${dataFmt} com ${formatKz(melhorDia.vendasKz)} (${pct}% do total)`,
        });

        // ── 2. Média por dia ──
        const media = report.totais.vendasKz / report.porDia.length;
        insights.push({
            icon: '📊',
            texto: `Média diária: ${formatKz(media)} em ${report.porDia.length} dia(s) com venda`,
        });
    }

    // ── 3. Melhor caixa ──
    if (report.porCaixa.length > 0) {
        const melhorCaixa = report.porCaixa[0];
        const pct =
            report.totais.vendasKz > 0
                ? Math.round((melhorCaixa.vendasKz / report.totais.vendasKz) * 100)
                : 0;
        insights.push({
            icon: '👑',
            texto: `Melhor caixa: ${melhorCaixa.name} — ${formatKz(melhorCaixa.vendasKz)} (${pct}% do total)`,
        });
    }

    // ── 4. Ticket médio ──
    if (report.totais.tokensEmitidos > 0) {
        const ticket = report.totais.vendasKz / report.totais.tokensEmitidos;
        insights.push({
            icon: '🎟️',
            texto: `Ticket médio: ${formatKz(ticket)} por token emitido`,
        });
    }

    // ── 5. Concentração por evento ──
    if (report.porEvento.length === 1 && report.totais.vendasKz > 0) {
        insights.push({
            icon: '🎯',
            texto: `Todas as vendas foram do evento "${report.porEvento[0].name}"`,
        });
    } else if (report.porEvento.length > 1) {
        const lider = report.porEvento[0];
        const pct = Math.round((lider.vendasKz / report.totais.vendasKz) * 100);
        insights.push({
            icon: '🏆',
            texto: `Evento líder: "${lider.name}" — ${pct}% das vendas do período`,
        });
    }

    if (insights.length === 0) return null;

    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-gradient-to-br from-arena-900 to-arena-800/50 border border-trofeu-500/20 flex flex-col gap-3';

    const header = document.createElement('div');
    header.className = 'flex items-center gap-2';
    header.innerHTML = `
    <span class="text-base">💡</span>
    <span class="text-xs font-bold text-arena-300 uppercase tracking-wider">Análise do período</span>
  `;
    card.appendChild(header);

    const lista = document.createElement('div');
    lista.className = 'grid grid-cols-1 md:grid-cols-2 gap-2';

    insights.forEach((insight) => {
        const linha = document.createElement('div');
        linha.className = 'flex items-start gap-2 text-xs';
        linha.innerHTML = `
      <span class="text-sm flex-shrink-0">${insight.icon}</span>
      <span class="text-arena-100 leading-relaxed">${insight.texto}</span>
    `;
        lista.appendChild(linha);
    });

    card.appendChild(lista);
    return card;
}
