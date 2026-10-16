// ============================================================
// PÁGINA: Redefinir Senha (Admin)
// ------------------------------------------------------------
// Usuário cola o código recebido + define nova senha.
// Email vem pré-preenchido do sessionStorage.
// ============================================================

import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { navigate } from '../lib/router';
import { api, ApiError } from '../lib/api';

export function ResetPasswordPage(): void {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    const emailSalvo = sessionStorage.getItem('reset_email') ?? '';

    const main = document.createElement('main');
    main.className =
        'min-h-screen min-h-dvh flex flex-col p-6 max-w-md mx-auto w-full';

    const topBar = document.createElement('div');
    topBar.className = 'mb-8';

    const btnBack = Button({
        label: '← Voltar',
        variant: 'ghost',
        onClick: () => navigate('/esqueci-senha'),
    });
    btnBack.classList.remove('w-full');
    btnBack.classList.add('w-auto', 'px-4');
    topBar.appendChild(btnBack);

    const header = document.createElement('header');
    header.className = 'mb-8';
    header.innerHTML = `
    <h1 class="text-2xl font-bold text-trofeu-500 mb-1">Redefinir senha</h1>
    <p class="text-arena-300 text-sm">
      Cole o código recebido por email e defina uma nova senha.
    </p>
  `;

    const form = document.createElement('form');
    form.className = 'flex flex-col gap-4';
    form.noValidate = true;
    form.addEventListener('submit', (e) => e.preventDefault());

    const emailInput = Input({
        label: 'Email',
        type: 'email',
        placeholder: 'seu@email.com',
        value: emailSalvo,
        required: true,
    });

    const tokenInput = Input({
        label: 'Código recebido',
        type: 'text',
        placeholder: 'Cole o código aqui',
        required: true,
    });

    const passwordInput = Input({
        label: 'Nova senha',
        type: 'password',
        placeholder: 'Mínimo de 8 caracteres',
        required: true,
    });

    const confirmInput = Input({
        label: 'Confirmar nova senha',
        type: 'password',
        placeholder: 'Mínimo de 8 caracteres',
        required: true,
    });

    const btnSubmit = Button({
        label: 'Redefinir senha',
        variant: 'primary',
        onClick: async () => {
            emailInput.clearError();
            tokenInput.clearError();
            passwordInput.clearError();
            confirmInput.clearError();

            const email = emailInput.getValue().trim();
            const token = tokenInput.getValue().trim();
            const newPassword = passwordInput.getValue();
            const confirm = confirmInput.getValue();

            if (!email) {
                emailInput.setError('Informe o seu email');
                return;
            }
            if (!token) {
                tokenInput.setError('Cole o código recebido');
                return;
            }
            if (!newPassword) {
                passwordInput.setError('Informe a nova senha');
                return;
            }
            if (newPassword.length < 8) {
                passwordInput.setError('Mínimo de 8 caracteres');
                return;
            }
            if (newPassword !== confirm) {
                confirmInput.setError('As senhas não coincidem');
                return;
            }

            try {
                await api.resetPassword(email, token, newPassword);
                sessionStorage.removeItem('reset_email');
                mostrarSucesso(main);
            } catch (err) {
                const msg =
                    err instanceof ApiError
                        ? err.message
                        : 'Erro ao redefinir senha. Tente novamente.';
                tokenInput.setError(msg);
            }
        },
    });

    const footer = document.createElement('p');
    footer.className = 'text-center text-sm text-arena-300 mt-6';
    footer.innerHTML = `
    Lembrou a senha?
    <a href="#/" class="text-sangue-500 hover:text-sangue-400 font-medium ml-1">
      Fazer login
    </a>
  `;

    form.appendChild(emailInput.element);
    form.appendChild(tokenInput.element);
    form.appendChild(passwordInput.element);
    form.appendChild(confirmInput.element);
    form.appendChild(btnSubmit);
    form.appendChild(footer);

    main.appendChild(topBar);
    main.appendChild(header);
    main.appendChild(form);
    app.appendChild(main);
}

// ------------------------------------------------------------
// Tela de sucesso
// ------------------------------------------------------------

function mostrarSucesso(main: HTMLElement): void {
    main.innerHTML = '';

    const content = document.createElement('div');
    content.className = 'flex-1 flex flex-col items-center justify-center text-center';
    content.innerHTML = `
    <div class="text-6xl mb-6">✅</div>
    <h1 class="text-2xl font-bold text-trofeu-500 mb-2">Senha redefinida!</h1>
    <p class="text-arena-300 text-sm mb-8">
      Sua senha foi atualizada. Agora você pode fazer login com a nova senha.
    </p>
  `;

    const btnIr = Button({
        label: 'Fazer login',
        variant: 'primary',
        onClick: () => navigate('/'),
    });

    main.appendChild(content);
    main.appendChild(btnIr);
}