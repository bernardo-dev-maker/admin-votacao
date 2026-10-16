import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { navigate } from '../lib/router';
import { api, ApiError } from '../lib/api';
import { session } from '../lib/session';

export function LoginPage(): void {
    const app = document.querySelector<HTMLDivElement>('#app');
    if (!app) throw new Error('Elemento #app não foi encontrado');
    app.innerHTML = '';

    if (session.isLoggedIn()) {
        navigate('/dashboard');
        return;
    }

    const main = document.createElement('main');
    main.className = 'min-h-screen min-h-dvh flex flex-col items-center justify-center p-6';

    const header = document.createElement('header');
    header.className = 'text-center mb-10';
    header.innerHTML = `
    <div class="text-7xl mb-6">🎤</div>
    <h1 class="text-4xl font-black text-trofeu-500 mb-2">RRPL · Admin</h1>
    <p class="text-arena-300 text-base">Entre com a sua conta</p>
  `;

    const form = document.createElement('form');
    form.className = 'flex flex-col gap-4 w-full max-w-md';
    form.noValidate = true;
    form.addEventListener('submit', (e) => e.preventDefault());

    const emailInput = Input({
        label: 'Email',
        type: 'email',
        placeholder: 'seu@email.com',
        required: true,
    });

    const passwordInput = Input({
        label: 'Password',
        type: 'password',
        placeholder: '••••••••',
        required: true,
    });

    const btnSubmit = Button({
        label: 'Entrar',
        variant: 'primary',
        size: 'md',
        onClick: async () => {
            emailInput.clearError();
            passwordInput.clearError();

            const email = emailInput.getValue().trim();
            const password = passwordInput.getValue();

            if (!email) {
                emailInput.setError('Informe o seu email');
                return;
            }
            if (!password) {
                passwordInput.setError('Informe a password');
                return;
            }

            try {
                const resposta = await api.login(email, password);
                session.setAuth(resposta);

                const user = session.getUser();
                if (!user || (user.role !== 'Admin' && user.role !== 'Plataforma')) {
                    session.clear();
                    passwordInput.setError('Acesso restrito a administradores.');
                    return;
                }

                navigate('/dashboard');
            } catch (err) {
                // Mostra a mensagem exata que o backend enviou
                // (cobre 401 senha errada, 403 bloqueado, 429 rate limit, etc.)
                const msg = err instanceof ApiError
                    ? err.message
                    : 'Erro ao entrar. Tente novamente.';


                passwordInput.setError(msg);
            }
        },
    });

    form.appendChild(emailInput.element);
    form.appendChild(passwordInput.element);
    form.appendChild(btnSubmit);

    // ── Rodapé: link "Esqueci a senha" ──
    const footer = document.createElement('p');
    footer.className = 'text-center text-sm text-arena-300 mt-2';
    footer.innerHTML = `
    <a href="#/esqueci-senha" class="text-sangue-500 hover:text-sangue-400 font-medium">
      Esqueci minha senha
    </a>
  `;
    form.appendChild(footer);

    main.appendChild(header);
    main.appendChild(form);
    app.appendChild(main);
}