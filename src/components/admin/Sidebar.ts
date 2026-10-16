import { session } from '../../lib/session';
import { navigate } from '../../lib/router';

export interface MenuItem {
    label: string;
    icon: string;
    route: string;
    adminOnly?: boolean;
    plataformaOnly?: boolean;
}

export const MENU_ITEMS: MenuItem[] = [
    { label: 'Dashboard', icon: '📊', route: '/dashboard' },
    { label: 'Eventos', icon: '🏆', route: '/eventos' },
    { label: 'Usuários', icon: '👥', route: '/usuarios' },
    { label: 'Limites', icon: '🎯', route: '/limites' },
    { label: 'Auditoria', icon: '🔍', route: '/auditoria' },
    { label: 'Financeiro', icon: '💰', route: '/financeiro' },
    { label: 'Configurações', icon: '⚙️', route: '/config', plataformaOnly: true },
];

export interface SidebarOptions {
    activeRoute: string;
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    onNavigate?: () => void;
}

export function Sidebar(options: SidebarOptions): HTMLElement {
    const { activeRoute, collapsed = false, onToggleCollapse, onNavigate } = options;
    const user = session.getUser();

    // Filtra menu conforme o role
    const items = MENU_ITEMS.filter((item) => {
        if (item.plataformaOnly && user?.role !== 'Plataforma') return false;
        return true;
    });

    const aside = document.createElement('aside');
    aside.className = [
        'h-screen bg-arena-900 border-r border-arena-800 flex flex-col transition-all duration-200',
        collapsed ? 'w-16' : 'w-56',
    ].join(' ');

    // ── Logo ──
    const logo = document.createElement('div');
    logo.className = 'p-4 border-b border-arena-800 flex items-center justify-center gap-2 min-h-[72px]';
    logo.innerHTML = collapsed
        ? `<span class="text-2xl">🎤</span>`
        : `<span class="text-2xl">🎤</span><span class="font-bold text-trofeu-500 tracking-wide">RRPL</span>`;

    // ── Menu ──
    const nav = document.createElement('nav');
    nav.className = 'flex-1 py-4 overflow-y-auto';

    items.forEach((item) => {
        const isActive = activeRoute === item.route;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
            'w-full flex items-center gap-3 px-4 py-3 mx-2 rounded-lg transition text-left',
            isActive
                ? 'bg-sangue-500/10 text-sangue-500 border-l-2 border-sangue-500'
                : 'text-arena-500 hover:bg-arena-800 hover:text-arena-100',
            collapsed ? 'justify-center' : '',
        ].join(' ');
        btn.innerHTML = `
      <span class="text-xl flex-shrink-0">${item.icon}</span>
      ${collapsed ? '' : `<span class="font-medium text-sm">${item.label}</span>`}
    `;
        btn.title = collapsed ? item.label : '';
        btn.addEventListener('click', () => {
            navigate(item.route);
            onNavigate?.();
        });
        nav.appendChild(btn);
    });

    // ── Rodapé: usuário + sair ──
    const footer = document.createElement('div');
    footer.className = 'p-4 border-t border-arena-800 flex flex-col gap-3';

    if (!collapsed) {
        footer.innerHTML = `
      <div class="flex flex-col">
        <span class="text-sm font-medium text-arena-100 truncate">${user?.name ?? 'Usuário'}</span>
        <span class="text-xs text-arena-500">${user?.role ?? ''}</span>
      </div>
    `;
    }

    const btnSair = document.createElement('button');
    btnSair.type = 'button';
    btnSair.className = collapsed
        ? 'w-full py-2 rounded-lg hover:bg-arena-800 text-arena-500 hover:text-erro-500 transition text-center text-lg'
        : 'w-full py-2 rounded-lg bg-arena-800 hover:bg-erro-500 text-arena-100 text-sm font-semibold transition';
    btnSair.textContent = collapsed ? '⎋' : 'Sair';
    btnSair.title = 'Sair';
    btnSair.addEventListener('click', () => {
        session.clear();
        navigate('/');
    });
    footer.appendChild(btnSair);

    // ── Botão colapsar (só desktop) ──
    if (onToggleCollapse) {
        const btnCollapse = document.createElement('button');
        btnCollapse.type = 'button';
        btnCollapse.className = 'absolute top-5 -right-3 hidden lg:flex w-6 h-6 rounded-full bg-arena-800 border border-arena-700 hover:bg-arena-700 text-arena-500 hover:text-arena-100 items-center justify-center text-xs';
        btnCollapse.textContent = collapsed ? '›' : '‹';
        btnCollapse.addEventListener('click', onToggleCollapse);
        aside.style.position = 'relative';
        aside.appendChild(btnCollapse);
    }

    aside.appendChild(logo);
    aside.appendChild(nav);
    aside.appendChild(footer);

    return aside;
}