import { AdminLayout } from '../layouts/AdminLayout';
import { PageHeader } from '../components/admin/PageHeader';
import { EventCard } from '../components/admin/EventCard';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { showToast } from '../components/Toast';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';
import type { EventListItem } from '../lib/type';
import { navigate } from '../lib/router';

let filtroAtual: 'ALL' | 'ACTIVE' | 'FINISHED' | 'DRAFT' = 'ALL';

export function EventosPage(): void {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    // Conteúdo da página
    const content = document.createElement('div');

    const header = PageHeader({
        title: 'Eventos',
        subtitle: 'Gerencie as batalhas da liga',
        action: {
            label: 'Novo Evento',
            icon: '+',
            onClick: abrirModalCriar,
        },
    });

    // ── Filtros ──
    const filtrosBar = document.createElement('div');
    filtrosBar.className = 'px-6 pb-2 flex gap-2 flex-wrap';

    const filtros: { key: typeof filtroAtual; label: string }[] = [
        { key: 'ALL', label: 'Todos' },
        { key: 'ACTIVE', label: 'Ativos' },
        { key: 'DRAFT', label: 'Rascunhos' },
        { key: 'FINISHED', label: 'Encerrados' },
    ];

    filtros.forEach((f) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isActive = filtroAtual === f.key;
        btn.className = isActive
            ? 'px-4 py-1.5 rounded-lg bg-sangue-500 text-white text-xs font-semibold transition'
            : 'px-4 py-1.5 rounded-lg bg-arena-900 border border-arena-800 text-arena-300 hover:text-arena-100 text-xs font-semibold transition';
        btn.textContent = f.label;
        btn.addEventListener('click', () => {
            filtroAtual = f.key;
            EventosPage();
        });
        filtrosBar.appendChild(btn);
    });

    // ── Lista ──
    const lista = document.createElement('div');
    lista.className = 'p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';
    lista.appendChild(LoadingState('A carregar eventos...'));

    content.appendChild(header);
    content.appendChild(filtrosBar);
    content.appendChild(lista);

    // Monta layout
    const layout = AdminLayout({ activeRoute: '/eventos', content });
    app.appendChild(layout);

    // Carrega dados
    carregarEventos(lista);
}

// ============================================================
// Carrega eventos da API
// ============================================================

async function carregarEventos(lista: HTMLElement): Promise<void> {
    lista.innerHTML = '';
    lista.appendChild(LoadingState('A carregar eventos...'));

    try {
        const status = filtroAtual === 'ALL' ? undefined : filtroAtual;
        const eventos = await api.getEventos(status);

        lista.innerHTML = '';

        if (eventos.length === 0) {
            lista.className = 'p-6';
            lista.appendChild(
                EmptyState({
                    icon: '🏆',
                    title: 'Nenhum evento encontrado',
                    description: 'Crie o primeiro evento pra começar.',
                    actionLabel: 'Novo Evento',
                    onAction: abrirModalCriar,
                }),
            );
            return;
        }

        lista.className = 'p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

        eventos.forEach((evento) => {
            lista.appendChild(
                EventCard({
                    evento,
                    onVerDetalhes: (e) => verDetalhes(e),
                    onAtivar: (e) => confirmarAtivar(e),
                    onEncerrar: (e) => confirmarEncerrar(e),
                }),
            );
        });
    } catch (err) {
        lista.innerHTML = '';
        lista.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar eventos',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => EventosPage(),
            }),
        );
    }
}

// ============================================================
// Ações
// ============================================================

function verDetalhes(evento: EventListItem): void {
    navigate(`/eventos/${evento.id}`);
}

function confirmarAtivar(evento: EventListItem): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';
    conteudo.innerHTML = `
    <p class="text-arena-100">Deseja ativar o evento <strong>${evento.name}</strong>?</p>
    <p class="text-arena-300 text-sm">O evento ficará visível para os eleitores e apto pra receber votos.</p>
  `;

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({
        title: 'Ativar evento',
        content: conteudo,
    });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className = 'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnConfirmar = document.createElement('button');
    btnConfirmar.type = 'button';
    btnConfirmar.className = 'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition';
    btnConfirmar.textContent = 'Ativar';

    btnConfirmar.addEventListener('click', async () => {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'A ativar...';
        try {
            await api.atualizarStatusEvento(evento.id, 'ACTIVE');
            modal.close();
            showToast({ message: 'Evento ativado!', type: 'success' });
            EventosPage();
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
    <p class="text-arena-300 text-sm">O sistema irá calcular o vencedor automaticamente com base nos votos. <strong>Essa ação não pode ser desfeita.</strong></p>
  `;

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({
        title: 'Encerrar evento',
        content: conteudo,
    });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className = 'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnConfirmar = document.createElement('button');
    btnConfirmar.type = 'button';
    btnConfirmar.className = 'flex-1 py-2 rounded-lg bg-erro-500 hover:bg-red-600 text-white font-semibold transition';
    btnConfirmar.textContent = 'Encerrar';

    btnConfirmar.addEventListener('click', async () => {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'A encerrar...';
        try {
            await api.atualizarStatusEvento(evento.id, 'FINISHED');
            modal.close();
            showToast({ message: 'Evento encerrado!', type: 'success' });
            EventosPage();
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
// Criar evento
// ============================================================

function abrirModalCriar(): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const nameInput = Input({
        label: 'Nome do evento',
        type: 'text',
        placeholder: 'Ex: Final RRPL 2026',
        required: true,
    });

    const descInput = Input({
        label: 'Descrição (opcional)',
        type: 'text',
        placeholder: 'Ex: Batalha decisiva',
    });

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({
        title: 'Novo evento',
        content: conteudo,
    });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className = 'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnCriar = document.createElement('button');
    btnCriar.type = 'button';
    btnCriar.className = 'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition';
    btnCriar.textContent = 'Criar';

    btnCriar.addEventListener('click', async () => {
        nameInput.clearError();
        const name = nameInput.getValue().trim();
        const desc = descInput.getValue().trim();

        if (!name) {
            nameInput.setError('Informe o nome do evento');
            return;
        }

        const user = session.getUser();
        if (!user) {
            showToast({ message: 'Sessão expirada.', type: 'error' });
            return;
        }

        btnCriar.disabled = true;
        btnCriar.textContent = 'A criar...';

        try {
            await api.criarEvento({
                name,
                description: desc,
                createdByUserId: user.id,
            });
            modal.close();
            showToast({ message: 'Evento criado!', type: 'success' });
            EventosPage();
        } catch (err) {
            btnCriar.disabled = false;
            btnCriar.textContent = 'Criar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao criar evento.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnCriar);
    conteudo.appendChild(nameInput.element);
    conteudo.appendChild(descInput.element);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}