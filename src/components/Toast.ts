export type ToastType = 'success' | 'error' | 'info';

export interface ToastOptions {
    message: string;
    type?: ToastType;
    duration?: number;
}

const TYPE_CONFIG: Record<ToastType, { bg: string; icon: string }> = {
    success: { bg: 'bg-sucesso-500', icon: '✅' },
    error: { bg: 'bg-erro-500', icon: '⚠️' },
    info: { bg: 'bg-arena-700', icon: 'ℹ️' },
};

export function showToast(options: ToastOptions): void {
    const { message, type = 'info', duration = 3000 } = options;
    const config = TYPE_CONFIG[type];

    const toast = document.createElement('div');
    toast.className = [
        'fixed', 'top-4', 'left-1/2', '-translate-x-1/2', 'z-[100]',
        'flex', 'items-center', 'gap-3', 'px-5', 'py-3', 'rounded-xl',
        'shadow-lg', 'text-white', 'font-medium', 'text-sm', 'max-w-[90vw]',
        'transition-all', 'duration-300', 'opacity-0', '-translate-y-2',
        config.bg,
    ].join(' ');

    toast.innerHTML = `<span class="text-lg">${config.icon}</span><span>${message}</span>`;

    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove('opacity-0', '-translate-y-2');
    });

    setTimeout(() => {
        toast.classList.add('opacity-0', '-translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}