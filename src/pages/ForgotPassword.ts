// ============================================================
// PÁGINA: Esqueci a Senha (Admin)
// ------------------------------------------------------------
// Mesmo fluxo do Eleitor: usuário digita email, recebe código,
// vai pra tela de reset com email pré-populado.
// ============================================================

import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { navigate } from '../lib/router';
import { api, ApiError } from '../lib/api';

export function ForgotPasswordPage(): void {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    const main = document.createElement('main');
    main.className =
        'min-h-screen min-h-dvh flex flex-col p-6 max-w-md mx-auto w-full';

    // -- Topo: botão voltar --
    const topBar = document.createElement('div');
    topBar.className = 'mb-8';

    const btnBack = Button({
        label: '← Voltar',
        variant: 'ghost',
        onClick: () => navigate('/'),
    });
    btnBack.classList.remove('w-full');
    btnBack.classList.add('w-auto', 'px-4');
    topBar.appendChild(btnBack);

    // -- Cabeçalho --
    const header = document.createElement('header');
    header.className = 'mb-8';
    header.innerHTML = `
    <h1 class="text-2xl font-bold text-trofeu-500 mb-1">Esqueci a senha</h1>
    <p class="text-arena-300 text-sm">
      Informe seu email e enviaremos um código de recuperação.
    </p>
  `;

    // -- Formulário --
    const form = document.createElement('form');
    form.className = 'flex flex-col gap-4';
    form.noValidate = true;
    form.addEventListener('submit', (e) => e.preventDefault());

    const emailInput = Input({
        label: 'Email',
        type: 'email',
        placeholder: 'seu@email.com',
        required: true,
    });

    const btnSubmit = Button({
        label: 'Enviar código',
        variant: 'primary',
        onClick: async () => {
            emailInput.clearError();

            const email = emailInput.getValue().trim();

            if (!email) {
                emailInput.setError('Informe o seu email');
                return;
            }

            try {
                await api.forgotPassword(email);

                // Salva o email pra pré-popular a tela de reset
                sessionStorage.setItem('reset_email', email);

                mostrarConfirmacao(main, email);
            } catch (err) {
                const msg =
                    err instanceof ApiError
                        ? err.message
                        : 'Erro ao enviar email. Tente novamente.';
                emailInput.setError(msg);
            }
        },
    });

    // -- Rodapé: link pra login --
    const footer = document.createElement('p');
    footer.className = 'text-center text-sm text-arena-300 mt-6';
    footer.innerHTML = `
    Lembrou a senha?
    <a href="#/" class="text-sangue-500 hover:text-sangue-400 font-medium ml-1">
      Fazer login
    </a>
  `;

    form.appendChild(emailInput.element);
    form.appendChild(btnSubmit);
    form.appendChild(footer);

    main.appendChild(topBar);
    main.appendChild(header);
    main.appendChild(form);
    app.appendChild(main);
}

// ------------------------------------------------------------
// Tela de confirmação
// ------------------------------------------------------------

function mostrarConfirmacao(main: HTMLElement, email: string): void {
    main.innerHTML = '';

    const content = document.createElement('div');
    content.className = 'flex-1 flex flex-col items-center justify-center text-center';
    content.innerHTML = `
    <div class="text-6xl mb-6">📧</div>
    <h1 class="text-2xl font-bold text-trofeu-500 mb-2">Verifique seu email</h1>
    <p class="text-arena-300 text-sm mb-2">
      Enviamos um código de recuperação para:
    </p>
    <p class="text-arena-100 font-medium mb-6">${email}</p>
    <p class="text-arena-300 text-xs">
      O código pode demorar alguns minutos. Verifique a caixa de spam se não encontrar.
    </p>
  `;

    const btnIr = Button({
        label: 'Já tenho o código',
        variant: 'primary',
        onClick: () => navigate('/reset-senha'),
    });

    const btnVoltar = Button({
        label: 'Usar outro email',
        variant: 'ghost',
        onClick: () => navigate('/esqueci-senha'),
    });
    btnVoltar.classList.remove('w-full');
    btnVoltar.classList.add('w-auto', 'px-6', 'mx-auto');

    main.appendChild(content);
    main.appendChild(btnIr);
    main.appendChild(btnVoltar);
}