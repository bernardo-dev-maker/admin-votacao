export type InputType = 'text' | 'email' | 'password' | 'number' | 'tel' | 'date';

export interface InputOptions {
    label: string;
    type?: InputType;
    placeholder?: string;
    value?: string;
    error?: string;
    disabled?: boolean;
    required?: boolean;
    onChange?: (value: string) => void;
}

export interface InputInstance {
    element: HTMLDivElement;
    getValue: () => string;
    setValue: (value: string) => void;
    setError: (message: string) => void;
    clearError: () => void;
}

const BASE_INPUT_CLASSES = [
    'w-full', 'px-4', 'py-3', 'rounded-xl', 'bg-arena-900', 'border',
    'border-arena-700', 'text-arena-100', 'placeholder:text-arena-500',
    'transition', 'focus:outline-none', 'focus:border-sangue-500',
    'focus:ring-2', 'focus:ring-sangue-500/30',
    'disabled:opacity-50', 'disabled:cursor-not-allowed',
].join(' ');

const ERROR_INPUT_CLASSES = [
    'border-erro-500', 'focus:border-erro-500', 'focus:ring-erro-500/30',
].join(' ');

export function Input(options: InputOptions): InputInstance {
    const label = options.label;
    const type: InputType = options.type ?? 'text';
    const placeholder = options.placeholder ?? '';
    const initialValue = options.value ?? '';
    const initialError = options.error ?? '';
    const disabled = options.disabled ?? false;
    const required = options.required ?? false;
    const onChange = options.onChange;

    const element = document.createElement('div');
    element.className = 'flex flex-col gap-1.5 w-full';

    const labelEl = document.createElement('label');
    labelEl.className = 'text-sm font-medium text-arena-100';
    labelEl.textContent = label;

    const inputEl = document.createElement('input');
    inputEl.type = type;
    inputEl.placeholder = placeholder;
    inputEl.value = initialValue;
    inputEl.disabled = disabled;
    inputEl.required = required;
    inputEl.className = BASE_INPUT_CLASSES;

    const errorEl = document.createElement('p');
    errorEl.className = 'text-xs text-erro-500 min-h-[16px]';
    errorEl.textContent = initialError;

    const inputId = `input-${Math.random().toString(36).slice(2, 9)}`;
    inputEl.id = inputId;
    labelEl.htmlFor = inputId;

    if (initialError) {
        inputEl.className = `${BASE_INPUT_CLASSES} ${ERROR_INPUT_CLASSES}`;
    }

    if (onChange) {
        inputEl.addEventListener('input', () => onChange(inputEl.value));
    }

    element.appendChild(labelEl);
    element.appendChild(inputEl);
    element.appendChild(errorEl);

    return {
        element,
        getValue: () => inputEl.value,
        setValue: (value: string) => { inputEl.value = value; },
        setError: (message: string) => {
            errorEl.textContent = message;
            inputEl.className = `${BASE_INPUT_CLASSES} ${ERROR_INPUT_CLASSES}`;
        },
        clearError: () => {
            errorEl.textContent = '';
            inputEl.className = BASE_INPUT_CLASSES;
        },
    };
}