export interface PageHeaderOptions {
    title: string;
    subtitle?: string;
    action?: {
        label: string;
        icon?: string;
        onClick: () => void;
    };
}

export function PageHeader(options: PageHeaderOptions): HTMLElement {
    const { title, subtitle, action } = options;

    const header = document.createElement('div');
    header.className = 'p-6 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4';

    const left = document.createElement('div');
    left.innerHTML = `
    <h1 class="text-2xl font-bold text-arena-100">${title}</h1>
    ${subtitle ? `<p class="text-sm text-arena-500 mt-1">${subtitle}</p>` : ''}
  `;

    header.appendChild(left);

    if (action) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'px-5 py-2.5 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold text-sm transition active:scale-[0.98] flex items-center gap-2 self-start sm:self-auto';
        btn.innerHTML = `${action.icon ? `<span>${action.icon}</span>` : ''}<span>${action.label}</span>`;
        btn.addEventListener('click', action.onClick);
        header.appendChild(btn);
    }

    return header;
}