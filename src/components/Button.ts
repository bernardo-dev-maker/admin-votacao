export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonOptions {
    label: string;
    variant?: ButtonVariant;
    onClick?: () => void;
    disabled?: boolean;
    loading?: boolean;
    size?: 'sm' | 'md';
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    primary: 'bg-sangue-500 hover:bg-sangue-600 text-white',
    secondary: 'bg-arena-800 hover:bg-arena-700 text-arena-100',
    ghost: 'bg-transparent hover:bg-arena-800 text-arena-100 border border-arena-700',
    danger: 'bg-erro-500 hover:bg-red-600 text-white',
};

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
    sm: 'py-2 px-4 text-sm',
    md: 'py-3 px-6 text-base',
};

export function Button(options: ButtonOptions): HTMLButtonElement {
    const {
        label,
        variant = 'primary',
        onClick,
        disabled = false,
        loading = false,
        size = 'md',
    } = options;

    const btn = document.createElement('button');
    btn.type = 'button';

    const base =
        'rounded-lg font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-[0.98]';

    btn.className = `${base} ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]}`;
    btn.disabled = disabled || loading;

    if (loading) {
        btn.innerHTML = `
      <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
      </svg>
      <span>A carregar...</span>
    `;
    } else {
        btn.textContent = label;
    }

    if (onClick) {
        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            onClick();
        });
    }

    return btn;
}