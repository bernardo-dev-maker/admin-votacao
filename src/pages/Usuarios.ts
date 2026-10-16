// ============================================================
// PÁGINA: Usuários
// ------------------------------------------------------------
// Regras de visibilidade:
//   PLATAFORMA → vê TODOS os roles
//   ADMIN      → vê apenas Admin, Caixa e Urna
//                (não vê Plataforma nem Eleitor)
// ============================================================

import { AdminLayout } from '../layouts/AdminLayout';
import { PageHeader } from '../components/admin/PageHeader';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { showToast } from '../components/Toast';
import { confirmarAcao } from '../components/confirmDialog';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';
import { formatDate } from '../lib/format';
import type { UserListItem, UserRole } from '../lib/type';

// ============================================================
// CONSTANTES
// ============================================================

const ROLES_TODAS: UserRole[] = ['Eleitor', 'Admin', 'Caixa', 'Urna', 'Plataforma'];
const ROLES_ADMIN_VE: UserRole[] = ['Admin', 'Caixa', 'Urna'];

// ============================================================
// ESTADO
// ============================================================

let usuariosCache: UserListItem[] = [];
let filtroRoleAtual = '';
let termoBuscaAtual = '';

let contentRef: HTMLElement | null = null;
let subtitleRef: HTMLElement | null = null;
let listContainerRef: HTMLElement | null = null;

// ============================================================
// HELPERS DE PERMISSÃO
// ============================================================

function isPlataforma(): boolean {
    return session.getUser()?.role === 'Plataforma';
}

// Roles que o usuário logado PODE ver
function rolesVisiveis(): UserRole[] {
    return isPlataforma() ? ROLES_TODAS : ROLES_ADMIN_VE;
}

// Roles que o usuário logado PODE criar
function rolesCriaveis(): UserRole[] {
    return isPlataforma() ? ROLES_TODAS : ROLES_ADMIN_VE;
}

// Verifica se um usuário é visível pro logado
function podeVer(usuario: UserListItem): boolean {
    if (isPlataforma()) return true;
    return ROLES_ADMIN_VE.includes(usuario.role);
}

// Verifica se o usuário logado pode EDITAR o nome de outro usuário
function podeEditarNome(u: UserListItem): boolean {
    const logged = session.getUser();
    if (!logged) return false;

    // Editar a si próprio — sempre permitido
    if (u.id === logged.id) return true;

    // Plataforma edita Admin e Caixa (não outros Plataformas)
    if (logged.role === 'Plataforma') {
        return u.role === 'Admin' || u.role === 'Caixa';
    }

    // Admin edita Caixa (não outros Admins, não Plataforma)
    if (logged.role === 'Admin') {
        return u.role === 'Caixa';
    }

    return false;
}

// ============================================================
// PÁGINA
// ============================================================

export async function UsuariosPage(): Promise<void> {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    usuariosCache = [];
    filtroRoleAtual = '';
    termoBuscaAtual = '';
    contentRef = null;
    subtitleRef = null;
    listContainerRef = null;

    const content = document.createElement('div');
    const layout = AdminLayout({ activeRoute: '/usuarios', content });
    app.appendChild(layout);

    await carregarUsuarios(content, '');
}

// ============================================================
// CARREGAMENTO
// ============================================================

async function carregarUsuarios(content: HTMLElement, filtroRole: string): Promise<void> {
    filtroRoleAtual = filtroRole;
    content.innerHTML = '';
    content.appendChild(LoadingState('A carregar usuários...'));

    try {
        const usuarios = await api.getUsuarios(filtroRole || undefined);
        // Filtra visibilidade ANTES de cachear
        usuariosCache = usuarios.filter(podeVer);
        montarEstrutura(content);
    } catch (err) {
        content.innerHTML = '';
        content.appendChild(
            EmptyState({
                icon: '⚠️',
                title: 'Erro ao carregar usuários',
                description: err instanceof ApiError ? err.message : 'Tente novamente.',
                actionLabel: 'Tentar novamente',
                onAction: () => carregarUsuarios(content, filtroRoleAtual),
            }),
        );
    }
}

// ============================================================
// MONTAGEM
// ============================================================

function montarEstrutura(content: HTMLElement): void {
    content.innerHTML = '';
    contentRef = content;

    // Header
    const header = document.createElement('div');
    header.className =
        'p-6 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4';

    const left = document.createElement('div');

    const title = document.createElement('h1');
    title.className = 'text-2xl font-bold text-arena-100';
    title.textContent = 'Usuários';
    left.appendChild(title);

    subtitleRef = document.createElement('p');
    subtitleRef.className = 'text-sm text-arena-300 mt-1';
    left.appendChild(subtitleRef);

    header.appendChild(left);

    const btnNovo = document.createElement('button');
    btnNovo.type = 'button';
    btnNovo.className =
        'px-5 py-2.5 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold text-sm transition active:scale-[0.98] flex items-center gap-2 self-start sm:self-auto';
    btnNovo.innerHTML = '<span>+</span><span>Novo Usuário</span>';
    btnNovo.addEventListener('click', () =>
        abrirModalCriar(content, filtroRoleAtual),
    );
    header.appendChild(btnNovo);

    content.appendChild(header);

    content.appendChild(criarBarraFiltros(content));

    listContainerRef = document.createElement('div');
    listContainerRef.className = 'p-6 pt-2';
    content.appendChild(listContainerRef);

    atualizarLista();
}

// ============================================================
// BARRA DE FILTROS (pills + busca)
// ============================================================

function criarBarraFiltros(content: HTMLElement): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'px-6 pt-4 flex flex-col gap-3';

    // ── Pills (só as roles visíveis) ──
    const pills = document.createElement('div');
    pills.className = 'flex flex-wrap gap-2';

    const opcoes: { label: string; valor: string }[] = [
        { label: 'Todos', valor: '' },
        ...rolesVisiveis().map((r) => ({ label: r, valor: r })),
    ];

    opcoes.forEach((op) => {
        const ativo = op.valor === filtroRoleAtual;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'px-4 py-2 rounded-lg text-xs font-semibold transition active:scale-[0.98]',
            ativo
                ? 'bg-sangue-500 text-white'
                : 'bg-arena-900 text-arena-300 hover:bg-arena-800 hover:text-arena-100 border border-arena-800',
        ].join(' ');
        btn.textContent = op.label;
        btn.addEventListener('click', () => {
            if (op.valor === filtroRoleAtual) return;
            carregarUsuarios(content, op.valor);
        });
        pills.appendChild(btn);
    });

    // ── Busca ──
    const buscaWrapper = document.createElement('div');
    buscaWrapper.className = 'relative w-full sm:max-w-md';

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
        atualizarLista();
    });

    btnLimpar.addEventListener('click', () => {
        termoBuscaAtual = '';
        input.value = '';
        btnLimpar.style.display = 'none';
        atualizarLista();
        input.focus();
    });

    buscaWrapper.appendChild(icone);
    buscaWrapper.appendChild(input);
    buscaWrapper.appendChild(btnLimpar);

    bar.appendChild(pills);
    bar.appendChild(buscaWrapper);

    return bar;
}

// ============================================================
// ATUALIZAR LISTA
// ============================================================

function atualizarLista(): void {
    if (!listContainerRef || !subtitleRef || !contentRef) return;

    // Aplica busca por termo
    const termo = termoBuscaAtual.trim().toLowerCase();
    const filtrados = usuariosCache.filter((u) => {
        if (!termo) return true;
        return (
            u.name.toLowerCase().includes(termo) ||
            u.email.toLowerCase().includes(termo)
        );
    });

    subtitleRef.textContent = termo
        ? `${filtrados.length} de ${usuariosCache.length} usuário(s) para "${termoBuscaAtual}"`
        : `${filtrados.length} usuário(s) ${filtroRoleAtual ? `com role "${filtroRoleAtual}"` : 'no total'
        }`;

    listContainerRef.innerHTML = '';

    if (filtrados.length === 0) {
        listContainerRef.appendChild(
            EmptyState({
                icon: termo ? '🔍' : '👥',
                title: termo ? 'Nenhum resultado' : 'Nenhum usuário encontrado',
                description: termo
                    ? `Tente outro termo ou limpe a busca.`
                    : isPlataforma()
                        ? 'Adicione o primeiro usuário pra começar.'
                        : 'Sua equipe não tem usuários cadastrados ainda.',
                actionLabel: termo ? undefined : 'Novo Usuário',
                onAction: termo
                    ? undefined
                    : () => abrirModalCriar(contentRef!, filtroRoleAtual),
            }),
        );
        return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

    filtrados.forEach((u) => {
        grid.appendChild(criarCardUsuario(u));
    });

    listContainerRef.appendChild(grid);
}

// ============================================================
// CARD DE USUÁRIO
// ============================================================

function criarCardUsuario(u: UserListItem): HTMLElement {
    const card = document.createElement('div');
    card.className =
        'p-4 rounded-2xl bg-arena-900 border border-arena-800 flex flex-col gap-3 transition hover:border-arena-700';

    const iniciais = u.name.charAt(0).toUpperCase();

    // Topo
    const topo = document.createElement('div');
    topo.className = 'flex items-center gap-3';
    topo.innerHTML = `
    <div class="w-12 h-12 rounded-full flex items-center justify-center bg-arena-800 ring-1 ring-arena-700 flex-shrink-0">
      <span class="text-lg font-black text-arena-300">${iniciais}</span>
    </div>
    <div class="flex flex-col min-w-0 flex-1">
      <span class="font-bold text-arena-100 truncate">${u.name}</span>
      <span class="text-xs text-arena-300 truncate">${u.email}</span>
    </div>
  `;

    // Badges
    const badges = document.createElement('div');
    badges.className = 'flex items-center gap-2 flex-wrap';
    badges.innerHTML = `
    <span class="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-arena-800 text-arena-100">
      ${u.role}
    </span>
    <span class="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${u.isActive
            ? 'bg-sucesso-500/15 text-sucesso-500'
            : 'bg-erro-500/15 text-erro-500'
        }">
      ${u.isActive ? '● Ativo' : '○ Inativo'}
    </span>
  `;

    // Data
    const meta = document.createElement('p');
    meta.className = 'text-xs text-arena-300';
    meta.textContent = `Criado em ${formatDate(u.createdAt)}`;

    card.appendChild(topo);
    card.appendChild(badges);
    card.appendChild(meta);

    // Ações — sempre visíveis
    const acoes = document.createElement('div');
    acoes.className = 'flex gap-2 pt-2 border-t border-arena-800';

    // Botão Editar (só se tiver permissão)
    if (podeEditarNome(u)) {
        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.className =
            'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 border border-arena-700 text-xs font-semibold transition';
        btnEditar.textContent = '✏️ Editar';
        btnEditar.addEventListener('click', () => abrirModalEditarNome(u));
        acoes.appendChild(btnEditar);
    }

    if (u.isActive) {
        const btnInativar = document.createElement('button');
        btnInativar.type = 'button';
        btnInativar.className =
            'flex-1 py-2 rounded-lg bg-erro-500/10 hover:bg-erro-500/20 text-erro-500 border border-erro-500/30 text-xs font-semibold transition';
        btnInativar.textContent = 'Inativar';
        btnInativar.addEventListener('click', () => confirmarInativar(u));
        acoes.appendChild(btnInativar);
    } else {
        const btnAtivar = document.createElement('button');
        btnAtivar.type = 'button';
        btnAtivar.className =
            'flex-1 py-2 rounded-lg bg-sucesso-500/10 hover:bg-sucesso-500/20 text-sucesso-500 border border-sucesso-500/30 text-xs font-semibold transition';
        btnAtivar.textContent = 'Ativar';
        btnAtivar.addEventListener('click', () => confirmarAtivar(u));
        acoes.appendChild(btnAtivar);
    }

    card.appendChild(acoes);

    return card;
}

// ============================================================
// AÇÕES
// ============================================================

function confirmarAtivar(user: UserListItem): void {
    confirmarAcao({
        titulo: 'Ativar usuário',
        mensagem: `Reativar o acesso de "${user.name}" (${user.email})?`,
        confirmarLabel: 'Ativar',
        variante: 'primary',
        onConfirmar: async () => {
            await api.ativarUsuario(user.id);
        },
        onSucesso: () => {
            showToast({ message: 'Usuário ativado.', type: 'success' });
            user.isActive = true;
            atualizarLista();
        },
    });
}

function confirmarInativar(user: UserListItem): void {
    confirmarAcao({
        titulo: 'Inativar usuário',
        mensagem: `Inativar o acesso de "${user.name}" (${user.email})? O usuário não poderá mais entrar no sistema até ser reativado.`,
        confirmarLabel: 'Inativar',
        variante: 'danger',
        onConfirmar: async () => {
            await api.inativarUsuario(user.id);
        },
        onSucesso: () => {
            showToast({ message: 'Usuário inativado.', type: 'success' });
            user.isActive = false;
            atualizarLista();
        },
    });
}

// ============================================================
// MODAL: CRIAR USUÁRIO
// ============================================================

function abrirModalCriar(content: HTMLElement, filtroRole: string): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const nameInput = Input({
        label: 'Nome completo',
        type: 'text',
        placeholder: 'Ex: Pedro Tembo',
        required: true,
    });

    const emailInput = Input({
        label: 'Email',
        type: 'email',
        placeholder: 'exemplo@rrpl.com',
        required: true,
    });

    const passwordInput = Input({
        label: 'Palavra-passe',
        type: 'password',
        placeholder: 'Mínimo 8 caracteres',
        required: true,
    });

    // Select de role — filtrado por permissão
    const roleWrapper = document.createElement('div');
    roleWrapper.className = 'flex flex-col gap-1.5';
    const roleLabel = document.createElement('label');
    roleLabel.className = 'text-sm font-medium text-arena-100';
    roleLabel.textContent = 'Tipo de usuário (role)';
    const roleSelect = document.createElement('select');
    roleSelect.className =
        'w-full px-4 py-3 rounded-xl bg-arena-900 border border-arena-700 text-arena-100 focus:outline-none focus:border-sangue-500 focus:ring-2 focus:ring-sangue-500/30 transition';

    rolesCriaveis().forEach((r) => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        roleSelect.appendChild(opt);
    });

    roleWrapper.appendChild(roleLabel);
    roleWrapper.appendChild(roleSelect);

    // Botões
    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Novo usuário', content: conteudo });

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition text-sm';
    btnCancelar.textContent = 'Cancelar';
    btnCancelar.addEventListener('click', () => modal.close());

    const btnCriar = document.createElement('button');
    btnCriar.type = 'button';
    btnCriar.className =
        'flex-1 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition text-sm active:scale-[0.98]';
    btnCriar.textContent = 'Criar';

    btnCriar.addEventListener('click', async () => {
        nameInput.clearError();
        emailInput.clearError();
        passwordInput.clearError();

        const name = nameInput.getValue().trim();
        const email = emailInput.getValue().trim();
        const password = passwordInput.getValue();
        const role = roleSelect.value;

        if (!name) {
            nameInput.setError('Informe o nome');
            return;
        }
        if (!email || !email.includes('@')) {
            emailInput.setError('Informe um email válido');
            return;
        }
        if (password.length < 8) {
            passwordInput.setError('Mínimo 8 caracteres');
            return;
        }

        btnCriar.disabled = true;
        btnCriar.textContent = 'A criar...';

        try {
            await api.criarUsuario({ name, email, password, role });
            modal.close();
            showToast({ message: 'Usuário criado.', type: 'success' });
            await carregarUsuarios(content, filtroRoleAtual);
        } catch (err) {
            btnCriar.disabled = false;
            btnCriar.textContent = 'Criar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao criar usuário.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnCriar);

    conteudo.appendChild(nameInput.element);
    conteudo.appendChild(emailInput.element);
    conteudo.appendChild(passwordInput.element);
    conteudo.appendChild(roleWrapper);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}

// ============================================================
// MODAL: EDITAR NOME
// ============================================================

function abrirModalEditarNome(user: UserListItem): void {
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const nameInput = Input({
        label: 'Nome completo',
        type: 'text',
        placeholder: 'Ex: Pedro Tembo',
        value: user.name,
        required: true,
    });

    // Botões
    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: 'Editar nome', content: conteudo });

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
        nameInput.clearError();

        const novoNome = nameInput.getValue().trim();

        if (!novoNome) {
            nameInput.setError('Informe o nome');
            return;
        }

        if (novoNome.length < 2) {
            nameInput.setError('Mínimo de 2 caracteres');
            return;
        }

        if (novoNome === user.name) {
            modal.close();
            return;
        }

        btnSalvar.disabled = true;
        btnSalvar.textContent = 'A salvar...';

        try {
            await api.atualizarNomeUsuario(user.id, novoNome);
            modal.close();
            showToast({ message: 'Nome atualizado.', type: 'success' });

            // Atualiza o cache local e re-renderiza
            user.name = novoNome;
            atualizarLista();
        } catch (err) {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Salvar';
            showToast({
                message: err instanceof ApiError ? err.message : 'Erro ao atualizar nome.',
                type: 'error',
            });
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnSalvar);

    conteudo.appendChild(nameInput.element);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}