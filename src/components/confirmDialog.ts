// ============================================================
// CONFIRM DIALOG
// ------------------------------------------------------------
// Modal de confirmação reutilizável para ações destrutivas.
//
// Uso:
//   confirmarAcao({
//     titulo: 'Deletar evento',
//     mensagem: 'Isso vai apagar o evento e todos os gladiadores.',
//     confirmarLabel: 'Deletar',
//     variante: 'danger',
//     onConfirmar: async () => { await api.deletarEvento(id); },
//   });
// ============================================================

import { Modal } from './Modal';

interface ConfirmarAcaoOptions {
    titulo: string;
    mensagem: string;
    confirmarLabel?: string; // default: 'Confirmar'
    cancelarLabel?: string;  // default: 'Cancelar'
    variante?: 'danger' | 'primary'; // default: 'danger'
    onConfirmar: () => Promise<void> | void;
    onSucesso?: () => void;
}

export function confirmarAcao(options: ConfirmarAcaoOptions): void {
    const {
        titulo,
        mensagem,
        confirmarLabel = 'Confirmar',
        cancelarLabel = 'Cancelar',
        variante = 'danger',
        onConfirmar,
        onSucesso,
    } = options;

    // ── Conteúdo do modal ──
    const conteudo = document.createElement('div');
    conteudo.className = 'flex flex-col gap-4';

    const texto = document.createElement('p');
    texto.className = 'text-arena-100 text-sm leading-relaxed';
    texto.textContent = mensagem;
    conteudo.appendChild(texto);

    const botoes = document.createElement('div');
    botoes.className = 'flex gap-2 mt-2';

    const modal = Modal({ title: titulo, content: conteudo, size: 'sm' });

    // ── Botão Cancelar ──
    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className =
        'flex-1 py-2 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 font-semibold transition text-sm';
    btnCancelar.textContent = cancelarLabel;
    btnCancelar.addEventListener('click', () => modal.close());

    // ── Botão Confirmar ──
    const btnConfirmar = document.createElement('button');
    btnConfirmar.type = 'button';
    const varianteClasses =
        variante === 'danger'
            ? 'bg-erro-500 hover:bg-red-600 text-white'
            : 'bg-sangue-500 hover:bg-sangue-600 text-white';
    btnConfirmar.className = `flex-1 py-2 rounded-lg ${varianteClasses} font-semibold transition text-sm active:scale-[0.98]`;
    btnConfirmar.textContent = confirmarLabel;

    btnConfirmar.addEventListener('click', async () => {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'A processar...';
        try {
            await onConfirmar();
            modal.close();
            onSucesso?.();
        } catch (err) {
            // Reabilita botão em caso de erro
            btnConfirmar.disabled = false;
            btnConfirmar.textContent = confirmarLabel;
            // Repassa o erro pra cima (quem chamou mostra o toast)
            throw err;
        }
    });

    botoes.appendChild(btnCancelar);
    botoes.appendChild(btnConfirmar);
    conteudo.appendChild(botoes);

    document.body.appendChild(modal.element);
}