export interface ModalOptions {
    title: string;
    content: HTMLElement;
    dismissible?: boolean;
    onClose?: () => void;
    size?: 'sm' | 'md' | 'lg';
}

export interface ModalInstance {
    element: HTMLDivElement;
    close: () => void;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
};

export function Modal(options: ModalOptions): ModalInstance {
    const { title, content, dismissible = true, onClose, size = 'md' } = options;

    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50';

    const card = document.createElement('div');
    card.className = `w-full ${SIZE_CLASSES[size]} bg-arena-900 border border-arena-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden`;

    const header = document.createElement('header');
    header.className = 'flex items-center justify-between p-5 border-b border-arena-800';

    const titleEl = document.createElement('h2');
    titleEl.className = 'text-lg font-bold text-arena-100';
    titleEl.textContent = title;

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'text-arena-500 hover:text-arena-100 transition text-xl leading-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-arena-800';
    btnClose.innerHTML = '✕';
    btnClose.setAttribute('aria-label', 'Fechar');

    header.appendChild(titleEl);
    header.appendChild(btnClose);

    const body = document.createElement('div');
    body.className = 'p-5 overflow-y-auto';
    body.appendChild(content);

    card.appendChild(header);
    card.appendChild(body);
    overlay.appendChild(card);

    let closed = false;

    function close(): void {
        if (closed) return;
        closed = true;
        overlay.remove();
        document.removeEventListener('keydown', handleEsc);
        onClose?.();
    }

    function handleEsc(e: Event): void {
        if ((e as KeyboardEvent).key === 'Escape' && dismissible) close();
    }

    btnClose.addEventListener('click', () => { if (dismissible) close(); });
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay && dismissible) close();
    });
    document.addEventListener('keydown', handleEsc);

    return { element: overlay, close };
}