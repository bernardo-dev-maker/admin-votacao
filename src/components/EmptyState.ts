export interface EmptyStateOptions {
    icon?: string;
    title: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
}

export function EmptyState(options: EmptyStateOptions): HTMLDivElement {
    const { icon = '📭', title, description, actionLabel, onAction } = options;

    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col items-center justify-center py-16 text-center';

    wrapper.innerHTML = `
    <div class="text-6xl mb-4">${icon}</div>
    <h3 class="text-lg font-semibold text-arena-100 mb-2">${title}</h3>
    ${description ? `<p class="text-sm text-arena-500 max-w-xs mb-6">${description}</p>` : ''}
  `;

    if (actionLabel && onAction) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'px-6 py-2 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white font-semibold transition';
        btn.textContent = actionLabel;
        btn.addEventListener('click', onAction);
        wrapper.appendChild(btn);
    }

    return wrapper;
}