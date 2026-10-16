// ============================================================
// PÁGINA: Detalhe do Evento
// ------------------------------------------------------------
// Central de gestão de um evento específico:
//   - Info do evento
//   - Ações: ativar, encerrar
//   - Lista de gladiadores
//   - Adicionar gladiador
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { showToast } from '../components/Toast';
import { api, ApiError } from '../lib/api';
import { navigate } from '../lib/router';
import { formatDate } from '../lib/format';
import type { EventListItem, Gladiador } from '../lib/type';
import { confirmarAcao } from '../components/confirmDialog';

// ============================================================
// ESTADO DO MÓDULO
// ============================================================

let eventoAtual: EventListItem | null = null;

// ============================================================
// PÁGINA
// ============================================================

export async function EventoDetalhePage(params: Record<string, string>): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    const eventoId = params.id;
    if (!eventoId) {
        navigate('/eventos');
        return;
    }

    const content = document.createElement('div');
    content.appendChild(LoadingState('A carregar evento...'));

    const layout = AdminLayout({ activeRoute: '/eventos', content });
    app.appendChild(layout);

    await carregarEvento(content, eventoId);
}

// ============================================================
// CARREGAMENTO
// ============================================================

async function carregarEvento(content: HTMLElement, eventoId: string): Promise<void> {
    content.innerHTML = '';
    content.appendChild(LoadingState('A carregar evento...'));

    try {
        const eventos = await api.getEventos();
        const evento = eventos.find((e) => e.id === eventoId);

        if (!evento) {
            content.innerHTML = '';
            content.appendChild(
                EmptyState({
                    icon: '❓',
                    title: 'Evento não encontrado',
                    description: 'Esse evento pode ter sido removido.',
                    actionLabel: 'Voltar pra eventos',
                    onAction: () => navigate('/eventos'),
                }),
            );
            return;
        }

        eventoAtual = evento;

        const gladiadores = await api.getPlacarParcial(evento.id);

        renderEvento(content, evento, gladiadores);
    } catch (err) {
        content.innerHTML = '';
        content.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar evento',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Voltar pra eventos',
                onAction: () => navigate('/eventos'),
            }),
        );
    }
}

// ============================================================
// RENDER
// ============================================================

function renderEvento(
    content: HTMLElement,
    evento: EventListItem,
    gladiadores: Gladiador[],
): void {
    content.innerHTML = '';

    const ehDraft = evento.status === 'DRAFT';
    const ehActive = evento.status === 'ACTIVE';
    const ehFinished = evento.status === 'FINISHED';

    // ── Botão voltar ──
    const voltarBar = document.createElement('div');
    voltarBar.className = 'p-6 pb-0';
    const btnVoltar = document.createElement('button');
    btnVoltar.type = 'button';
    btnVoltar.className = 'text-xs text-arena-300 hover:text-trofeu-500 transition flex items-center gap-1';
    btnVoltar.textContent = '← Voltar pra eventos';
    btnVoltar.addEventListener('click', () => navigate('/eventos'));
    voltarBar.appendChild(btnVoltar);

    // ── Header ──
    const header = document.createElement('div');
    header.className = 'p-6 flex flex-col gap-4';

    const statusCfg = getStatusConfig(evento.status);

    const headerTop = document.createElement('div');
    headerTop.className = 'flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4';
    headerTop.innerHTML = `
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-2 mb-2">
        <span class="w-2 h-2 rounded-full ${statusCfg.dot}"></span>
        <span class="text-xs font-bold uppercase tracking-wider ${statusCfg.color}">${statusCfg.label}</span>
      </div>
      <h1 class="text-3xl font-black text-arena-100 mb-2">${evento.name}</h1>
      ${evento.description ? `<p class="text-sm text-arena-300">${evento.description}</p>` : ''}
    </div>
  `;

    // ── Ações do evento (condicionais ao status) ──
    const acoes = document.createElement('div');
    acoes.className = 'flex flex-wrap gap-2';

    if (ehDraft) {
        acoes.appendChild(
            criarBotaoAcao('Ativar', 'primary', () => confirmarAtivar(evento)),
        );
        acoes.appendChild(
            criarBotaoAcao('Deletar', 'danger', () => confirmarDeletarEvento(evento)),
        );
    }

    if (ehActive) {
        acoes.appendChild(
            criarBotaoAcao('Encerrar', 'danger', () => confirmarEncerrar(evento)),
        );
    }

    headerTop.appendChild(acoes);

    // ── Cores do status (NOVAS) ──
    const statusColors: Record<string, string> = {
        DRAFT: 'text-trofeu-500',    // amarelo/laranja
        ACTIVE: 'text-sucesso-500',  // verde
        FINISHED: 'text-erro-500',   // vermelho
    };
    const statusColor = statusColors[evento.status] ?? 'text-arena-100';

    const stats = document.createElement('div');
    stats.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3';
    stats.innerHTML = `
    ${criarStat('👥', 'Gladiadores', String(evento.totalGladiators))}
    ${criarStat('🗳️', 'Votos totais', evento.totalVotes.toLocaleString('pt-BR'))}
    ${criarStat('📅', 'Criado em', formatDate(evento.createdAt))}
    ${criarStat(
        '🏁',
        evento.finishedAt ? 'Encerrado em' : 'Status',
        evento.finishedAt ? formatDate(evento.finishedAt) : statusCfg.label,
        evento.finishedAt ? statusColors.FINISHED : statusColor,
    )}
  `;

    header.appendChild(headerTop);
    header.appendChild(stats);

    // Vencedor (se encerrado)
    if (evento.winnerStageName) {
        const vencedor = document.createElement('div');
        vencedor.className = 'p-4 rounded-2xl bg-trofeu-500/10 border border-trofeu-500/40 flex items-center gap-3';
        vencedor.innerHTML = `
      <span class="text-3xl">🏆</span>
      <div class="flex flex-col">
        <span class="text-xs text-arena-300 uppercase tracking-wider">Vencedor</span>
        <span class="text-lg font-bold text-trofeu-500">${evento.winnerStageName}</span>
      </div>
    `;
        header.appendChild(vencedor);
    }

    // ── Seção gladiadores ──
    const section = document.createElement('div');
    section.className = 'p-6 pt-0';

    const sectionHeader = document.createElement('div');
    sectionHeader.className = 'flex items-center justify-between mb-4';
    sectionHeader.innerHTML = `
    <h2 class="text-sm font-semibold text-arena-300 uppercase tracking-wider">
      Gladiadores (${gladiadores.length})
    </h2>
  `;

    if (ehDraft) {
        const btnAdicionar = document.createElement('button');
        btnAdicionar.type = 'button';
        btnAdicionar.className = 'px-4 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-semibold transition active:scale-[0.98]';
        btnAdicionar.textContent = '+ Adicionar Gladiador';
        btnAdicionar.addEventListener('click', () =>
            abrirModalGladiador(evento, null, () => recarregar(content, evento.id)),
        );
        sectionHeader.appendChild(btnAdicionar);
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

    if (gladiadores.length === 0) {
        section.appendChild(sectionHeader);
        section.appendChild(
            EmptyState({
                icon: '⚔️',
                title: 'Nenhum gladiador ainda',
                description: ehDraft
                    ? 'Adicione o primeiro gladiador pra esse evento.'
                    : 'Esse evento não tem gladiadores.',
                actionLabel: ehDraft ? 'Adicionar Gladiador' : undefined,
                onAction: ehDraft
                    ? () => abrirModalGladiador(evento, null, () => recarregar(content, evento.id))
                    : undefined,
            }),
        );
    } else {
        const ordenados = [...gladiadores].sort(
            (a, b) => (b.totalVotes ?? 0) - (a.totalVotes ?? 0),
        );

        const totalVotos = ordenados.reduce(
            (acc, g) => acc + (g.totalVotes ?? 0),
            0,
        );

        const maiorVotos = ordenados[0]?.totalVotes ?? 0;

        ordenados.forEach((g) => {
            const isLeader = maiorVotos > 0 && (g.totalVotes ?? 0) === maiorVotos;

            grid.appendChild(
                criarCardGladiador(
                    g,
                    isLeader,
                    totalVotos,
                    ehDraft,
                    ehActive,
                    evento,
                    () => recarregar(content, evento.id),
                ),
            );
        });

        section.appendChild(sectionHeader);
        section.appendChild(grid);
    }

    content.appendChild(voltarBar);
    content.appendChild(header);
    content.appendChild(section);
}

// ============================================================
// HELPERS DE RENDER
// ============================================================

function getStatusConfig(status: string): { label: string; color: string; dot: string } {
    const config: Record<string, { label: string; color: string; dot: string }> = {
        DRAFT: { label: 'Rascunho', color: 'text-trofeu-500', dot: 'bg-trofeu-500' },
        ACTIVE: { label: 'Ativo', color: 'text-sucesso-500', dot: 'bg-sucesso-500' },
        FINISHED: { label: 'Encerrado', color: 'text-erro-500', dot: 'bg-erro-500' },
    };
    return config[status] ?? config.DRAFT;
}

function criarStat(
    icon: string,
    label: string,
    value: string,
    colorClass = 'text-arena-100',
): string {
    return `
    <div class="p-4 rounded-xl bg-arena-900 border border-arena-800 flex flex-col gap-1">
      <span class="text-lg">${icon}</span>
      <span class="text-xs text-arena-300 uppercase tracking-wider font-semibold">${label}</span>
      <span class="text-base font-bold ${colorClass} truncate">${value}</span>
    </div>
  `;
}

function criarBotaoAcao(
    label: string,
    variant: 'primary' | 'danger' | 'secondary',
    onClick: () => void,
): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    const variants = {
        primary: 'bg-sangue-500 hover:bg-sangue-600 text-white',
        danger: 'bg-erro-500 hover:bg-red-600 text-white',
        secondary: 'bg-arena-800 hover:bg-arena-700 text-arena-100',
    };
    btn.className = `px-4 py-2 rounded-lg text-xs font-semibold transition active:scale-[0.98] ${variants[variant]}`;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
}

function criarCardGladiador(
    g: Gladiador,
    isLeader: boolean,
    totalVotos: number,
    ehDraft: boolean,
    ehActive: boolean,
    evento: EventListItem,
    onReload: () => void,
): HTMLElement {
    const card = document.createElement('div');

    card.className = [
        'p-4 rounded-2xl border flex flex-col gap-3 transition',
        isLeader
            ? 'bg-trofeu-500/5 border-trofeu-500/50'
            : 'bg-arena-900 border-arena-800',
    ].join(' ');

    const iniciais = g.stageName.charAt(0).toUpperCase();
    const votos = g.totalVotes ?? 0;
    const pct = totalVotos > 0 ? votos / totalVotos : 0;
    const pctVisual = Math.round(pct * 100);

    const avatarRing = isLeader ? 'ring-2 ring-trofeu-500' : 'ring-1 ring-arena-700';

    const nomeCor = isLeader ? 'text-trofeu-500' : 'text-arena-100';
    const votosCor = isLeader ? 'text-trofeu-500' : 'text-arena-100';
    const barraCor = isLeader ? 'bg-trofeu-500' : 'bg-sangue-500';

    const topo = document.createElement('div');
    topo.className = 'flex flex-col items-center gap-2 text-center';
    topo.innerHTML = `
    <div class="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center bg-arena-800 flex-shrink-0 ${avatarRing}">
      ${g.photoUrl
            ? `<img src="${g.photoUrl}" alt="${g.stageName}" class="w-full h-full object-cover" />`
            : `<span class="text-2xl font-black text-arena-300">${iniciais}</span>`
        }
    </div>
    <div class="flex flex-col min-w-0 w-full">
      <span class="font-bold ${nomeCor} truncate">
        ${isLeader ? '🏆 ' : ''}${g.stageName}
      </span>
      <span class="text-xs text-arena-300 truncate">${g.name}</span>
    </div>
  `;

    const votosBloco = document.createElement('div');
    votosBloco.className = 'flex flex-col gap-2 w-full';
    votosBloco.innerHTML = `
    <div class="flex items-baseline justify-center gap-1.5">
      <span class="text-3xl font-black ${votosCor}">${votos.toLocaleString('pt-BR')}</span>
      <span class="text-xs text-arena-300">${votos === 1 ? 'voto' : 'votos'}</span>
    </div>
    <div class="flex items-center gap-2">
      <div class="flex-1 h-1.5 rounded-full bg-arena-800 overflow-hidden">
        <div class="h-full rounded-full ${barraCor} transition-all duration-500" style="width: ${pctVisual}%"></div>
      </div>
      <span class="text-xs font-semibold text-arena-300 w-9 text-right">${pctVisual}%</span>
    </div>
  `;

    card.appendChild(topo);
    card.appendChild(votosBloco);

    const temEditar = ehDraft || ehActive;
    const temDeletar = ehDraft;

    if (temEditar || temDeletar) {
        const acoes = document.createElement('div');
        acoes.className = 'flex gap-2 pt-2 border-t border-arena-800';

        if (temEditar) {
            const btnEditar = document.createElement('button');
            btnEditar.type = 'button';
            btnEditar.className =
                'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
            btnEditar.textContent = 'Editar';
            btnEditar.addEventListener('click', () =>
                abrirModalGladiador(evento, g, onReload),
            );
            acoes.appendChild(btnEditar);
        }

        if (temDeletar) {
            const btnDeletar = document.createElement('button');
            btnDeletar.type = 'button';
            btnDeletar.className =
                'flex-1 py-2 rounded-lg bg-erro-500/10 hover:bg-erro-500/20 text-erro-500 border border-erro-500/30 text-xs font-semibold transition';
            btnDeletar.textContent = 'Deletar';
            btnDeletar.addEventListener('click', () =>
                confirmarDeletarGladiador(g, onReload),
            );
            acoes.appendChild(btnDeletar);
        }

        card.appendChild(acoes);
    }

    return card;
}

// ============================================================
// AÇÕES
// ============================================================

async function recarregar(content: HTMLElement, eventoId: string): Promise<void> {
    await carregarEvento(content, eventoId);
}

function confirmarAtivar(evento: EventListItem): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';
    conteudo.innerHTML = `
    <p class="text-arena-100">Deseja ativar o evento <strong>${evento.name}</strong>?</p>
    <p class="text-arena-300 text-sm">O evento ficará visível para os eleitores.</p>
  `;

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Ativar evento', content: conteudo });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnConfirmar = document.createElement('button');
    btnConfirmar.type = 'button';
    btnConfirmar.className =
        'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition';
    btnConfirmar.textContent = 'Ativar';

    btnConfirmar.addEventListener('click', async () => {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'A ativar...';
        try {
            await api.atualizarStatusEvento(evento.id, 'ACTIVE');
            modal.close();
            showToast({ message: 'Evento ativado!', type: 'success' });
            const content = document.querySelector<HTMLElement>('.flex-1 > main > div');
            if (content) recarregar(content, evento.id);
        } catch (err) {
            btnConfirmar.disabled = false;
            btnConfirmar.textContent = 'Ativar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao ativar.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnConfirmar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

function confirmarEncerrar(evento: EventListItem): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';
    conteudo.innerHTML = `
    <p class="text-arena-100">Deseja encerrar o evento <strong>${evento.name}</strong>?</p>
    <p class="text-arena-300 text-sm">
      O sistema irá calcular o vencedor automaticamente. <strong>Não pode ser desfeito.</strong>
    </p>
  `;

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Encerrar evento', content: conteudo });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnConfirmar = document.createElement('button');
    btnConfirmar.type = 'button';
    btnConfirmar.className =
        'flex-1 py-2 rounded-lg bg-erro-500 hover:bg-red-600 text-white font-semibold transition';
    btnConfirmar.textContent = 'Encerrar';

    btnConfirmar.addEventListener('click', async () => {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'A encerrar...';
        try {
            await api.atualizarStatusEvento(evento.id, 'FINISHED');
            modal.close();
            showToast({ message: 'Evento encerrado!', type: 'success' });
            const content = document.querySelector<HTMLElement>('.flex-1 > main > div');
            if (content) recarregar(content, evento.id);
        } catch (err) {
            btnConfirmar.disabled = false;
            btnConfirmar.textContent = 'Encerrar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao encerrar.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnConfirmar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

// ============================================================
// DELETE — EVENTO
// ============================================================

function confirmarDeletarEvento(evento: EventListItem): void {
    confirmarAcao({
        titulo: 'Deletar evento',
        mensagem: `Tem certeza que deseja deletar "${evento.name}"? Todos os ${evento.totalGladiators} gladiador(es) desse evento também serão removidos. Essa ação não pode ser desfeita.`,
        confirmarLabel: 'Deletar evento',
        variante: 'danger',
        onConfirmar: async () => {
            await api.deletarEvento(evento.id);
        },
        onSucesso: () => {
            showToast({ message: 'Evento deletado.', type: 'success' });
            navigate('/eventos');
        },
    });
}

// ============================================================
// DELETE — GLADIADOR
// ============================================================

function confirmarDeletarGladiador(
    gladiador: Gladiador,
    onReload: () => void,
): void {
    confirmarAcao({
        titulo: 'Deletar gladiador',
        mensagem: `Tem certeza que deseja deletar "${gladiador.stageName}"? Essa ação não pode ser desfeita.`,
        confirmarLabel: 'Deletar',
        variante: 'danger',
        onConfirmar: async () => {
            await api.deletarGladiador(gladiador.id);
        },
        onSucesso: () => {
            showToast({ message: 'Gladiador deletado.', type: 'success' });
            onReload();
        },
    });
}

// ============================================================
// MODAL: ADICIONAR/EDITAR GLADIADOR (com upload de foto)
// ============================================================

function abrirModalGladiador(
    evento: EventListItem,
    gladiador: Gladiador | null,
    onSucesso: () => void,
): void {
    const editando = gladiador !== null;

    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const nameInput = Input({
        label: 'Nome real',
        type: 'text',
        placeholder: 'Ex: Pedro Tembo',
        value: gladiador?.name ?? '',
        required: true,
    });

    const stageNameInput = Input({
        label: 'Nome artístico (stage name)',
        type: 'text',
        placeholder: 'Ex: Tembo Tembo',
        value: gladiador?.stageName ?? '',
        required: true,
    });

    // ── Bloco de upload de foto ──
    const fotoWrapper = document.createElement('div');
    fotoWrapper.className = 'flex flex-col gap-2';

    const fotoLabel = document.createElement('label');
    fotoLabel.className = 'text-sm font-medium text-arena-100';
    fotoLabel.textContent = 'Foto (opcional)';

    const previewWrapper = document.createElement('div');
    previewWrapper.className =
        'w-full h-40 rounded-xl bg-arena-900 border border-arena-700 flex items-center justify-center overflow-hidden relative';

    let fotoUrl: string | null = gladiador?.photoUrl ?? null;
    let ficheiroSelecionado: File | null = null;

    function renderPreview(): void {
        previewWrapper.innerHTML = '';

        if (fotoUrl) {
            const img = document.createElement('img');
            img.src = fotoUrl;
            img.alt = 'Preview';
            img.className = 'w-full h-full object-cover';
            previewWrapper.appendChild(img);
        } else {
            const placeholder = document.createElement('span');
            placeholder.className = 'text-arena-500 text-sm text-center px-4';
            placeholder.textContent = 'Sem foto · clique em "Escolher foto"';
            previewWrapper.appendChild(placeholder);
        }
    }

    renderPreview();

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/jpeg,image/jpg,image/png,image/webp';
    fileInput.style.display = 'none';

    const fotoBotoes = document.createElement('div');
    fotoBotoes.className = 'flex gap-2';

    const btnEscolher = document.createElement('button');
    btnEscolher.type = 'button';
    btnEscolher.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
    btnEscolher.textContent = '📷 Escolher foto';
    btnEscolher.addEventListener('click', () => fileInput.click());

    const btnRemover = document.createElement('button');
    btnRemover.type = 'button';
    btnRemover.className =
        'py-2 px-4 rounded-lg bg-erro-500/10 hover:bg-erro-500/20 text-erro-500 border border-erro-500/30 text-xs font-semibold transition';
    btnRemover.textContent = 'Remover';
    btnRemover.style.display = fotoUrl || ficheiroSelecionado ? 'block' : 'none';
    btnRemover.addEventListener('click', () => {
        fotoUrl = null;
        ficheiroSelecionado = null;
        fileInput.value = '';
        btnRemover.style.display = 'none';
        renderPreview();
    });

    fileInput.addEventListener('change', () => {
        const file = fileInput.files?.[0];
        if (!file) return;

        ficheiroSelecionado = file;
        fotoUrl = URL.createObjectURL(file);
        btnRemover.style.display = 'block';
        renderPreview();
    });

    fotoBotoes.appendChild(btnEscolher);
    fotoBotoes.appendChild(btnRemover);

    fotoWrapper.appendChild(fotoLabel);
    fotoWrapper.appendChild(previewWrapper);
    fotoWrapper.appendChild(fileInput);
    fotoWrapper.appendChild(fotoBotoes);

    // ── Botões principais ──
    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({
        title: editando ? 'Editar gladiador' : 'Novo gladiador',
        content: conteudo,
    });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnSalvar = document.createElement('button');
    btnSalvar.type = 'button';
    btnSalvar.className =
        'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition';
    btnSalvar.textContent = editando ? 'Salvar' : 'Adicionar';

    btnSalvar.addEventListener('click', async () => {
        nameInput.clearError();
        stageNameInput.clearError();

        const name = nameInput.getValue().trim();
        const stageName = stageNameInput.getValue().trim();

        if (!name) {
            nameInput.setError('Informe o nome real');
            return;
        }
        if (!stageName) {
            stageNameInput.setError('Informe o stage name');
            return;
        }

        btnSalvar.disabled = true;
        btnSalvar.textContent = 'A processar...';

        try {
            // ── 1. Se há um ficheiro novo, comprime + faz upload ──
            let urlFinal: string | null = fotoUrl;

            if (ficheiroSelecionado) {
                btnSalvar.textContent = 'A comprimir...';
                const ficheiroComprimido = await comprimirImagem(ficheiroSelecionado);

                btnSalvar.textContent = 'A enviar foto...';
                const resposta = await api.uploadFotoGladiador(ficheiroComprimido);
                urlFinal = resposta.url;
            }

            // ── 2. Cria ou atualiza o gladiador ──
            btnSalvar.textContent = 'A salvar...';

            if (editando && gladiador) {
                await api.atualizarGladiador(gladiador.id, {
                    name,
                    stageName,
                    photoUrl: urlFinal,
                });
                showToast({ message: 'Gladiador atualizado!', type: 'success' });
            } else {
                await api.criarGladiador({
                    eventId: evento.id,
                    name,
                    stageName,
                    photoUrl: urlFinal,
                });
                showToast({ message: 'Gladiador adicionado!', type: 'success' });
            }
            modal.close();
            onSucesso();
        } catch (err) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = editando ? 'Salvar' : 'Adicionar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao salvar.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnSalvar);

    conteudo.appendChild(nameInput.element);
    conteudo.appendChild(stageNameInput.element);
    conteudo.appendChild(fotoWrapper);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

// ============================================================
// HELPERS: compressão de imagem no browser
// ============================================================

async function comprimirImagem(file: File): Promise<File> {
    const MAX_LADO = 1600;
    const QUALIDADE = 0.85;

    if (file.size < 1024 * 1024) return file;

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imagem = new Image();
        imagem.onload = () => resolve(imagem);
        imagem.onerror = reject;
        imagem.src = URL.createObjectURL(file);
    });

    let { width, height } = img;
    if (width > MAX_LADO || height > MAX_LADO) {
        if (width > height) {
            height = Math.round((height * MAX_LADO) / width);
            width = MAX_LADO;
        } else {
            width = Math.round((width * MAX_LADO) / height);
            height = MAX_LADO;
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', QUALIDADE),
    );

    if (!blob || blob.size >= file.size) return file;

    const nomeBase = file.name.replace(/\.\w+$/, '.jpg');
    return new File([blob], nomeBase, { type: 'image/jpeg' });
}