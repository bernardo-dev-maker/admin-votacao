export interface TopbarOptions {
    title: string;
    onMenuClick: () => void;
}

export function Topbar(options: TopbarOptions): HTMLElement {
    const { title, onMenuClick } = options;

    const header = document.createElement('header');
    header.className = 'lg:hidden sticky top-0 z-40 bg-arena-900 border-b border-arena-800 flex items-center gap-3 px-4 py-3';

    header.innerHTML = `
    <button id="btn-menu-mobile" type="button" class="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-arena-800 text-arena-100 text-xl transition">
      ☰
    </button>
    <h1 class="font-bold text-arena-100 truncate flex-1">${title}</h1>
  `;

    header.querySelector('#btn-menu-mobile')?.addEventListener('click', onMenuClick);

    return header;
}