import { Sidebar, MENU_ITEMS } from '../components/admin/Sidebar';
import { Topbar } from '../components/admin/Topbar';

export interface AdminLayoutOptions {
    activeRoute: string;
    content: HTMLElement;
}

let collapsedState = false;

export function AdminLayout(options: AdminLayoutOptions): HTMLElement {
    const { activeRoute, content } = options;

    const currentItem = MENU_ITEMS.find((m) => m.route === activeRoute);
    const pageTitle = currentItem?.label ?? 'Painel';

    // ── Wrapper geral ──
    const wrapper = document.createElement('div');
    wrapper.className = 'min-h-screen min-h-dvh flex bg-arena-950';

    // ── Container esquerdo (Sidebar fixo, só desktop) ──
    const sidebarContainer = document.createElement('div');
    sidebarContainer.className = 'hidden lg:block relative z-30';

    function renderSidebar() {
        sidebarContainer.innerHTML = '';
        sidebarContainer.appendChild(
            Sidebar({
                activeRoute,
                collapsed: collapsedState,
                onToggleCollapse: () => {
                    collapsedState = !collapsedState;
                    renderSidebar();
                },
            }),
        );
    }
    renderSidebar();

    // ── Drawer mobile (sidebar por cima) ──
    const drawer = document.createElement('div');
    drawer.className = 'fixed inset-0 z-50 hidden lg:hidden';

    function openDrawer() {
        drawer.classList.remove('hidden');
        drawer.innerHTML = '';

        const backdrop = document.createElement('div');
        backdrop.className = 'absolute inset-0 bg-black/70';
        backdrop.addEventListener('click', closeDrawer);

        const sidebarMobile = Sidebar({
            activeRoute,
            collapsed: false,
            onNavigate: closeDrawer,
        });
        sidebarMobile.classList.add('relative', 'z-10', 'shadow-2xl');

        drawer.appendChild(backdrop);
        drawer.appendChild(sidebarMobile);
    }

    function closeDrawer() {
        drawer.classList.add('hidden');
        drawer.innerHTML = '';
    }

    // ── Área principal (topbar + conteúdo) ──
    const mainArea = document.createElement('div');
    mainArea.className = 'flex-1 flex flex-col min-w-0';

    const topbar = Topbar({
        title: pageTitle,
        onMenuClick: openDrawer,
    });

    const main = document.createElement('main');
    main.className = 'flex-1 overflow-x-hidden';
    main.appendChild(content);

    mainArea.appendChild(topbar);
    mainArea.appendChild(main);

    // ── Monta ──
    wrapper.appendChild(sidebarContainer);
    wrapper.appendChild(mainArea);
    wrapper.appendChild(drawer);

    return wrapper;
}