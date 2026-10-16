import type { EventListItem } from '../../lib/type';
import { formatDate } from '../../lib/format';

export interface EventCardOptions {
    evento: EventListItem;
    onVerDetalhes: (evento: EventListItem) => void;
    onAtivar: (evento: EventListItem) => void;
    onEncerrar: (evento: EventListItem) => void;
}

// ── Cores por status ──
// Rascunho  → amarelo/dourado
// Ativo     → verde
// Encerrado → vermelho
const STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
    DRAFT: { label: 'Rascunho', color: 'text-trofeu-500', dot: 'bg-trofeu-500' },
    ACTIVE: { label: 'Ativo', color: 'text-sucesso-500', dot: 'bg-sucesso-500' },
    FINISHED: { label: 'Encerrado', color: 'text-erro-500', dot: 'bg-erro-500' },
};

export function EventCard(options: EventCardOptions): HTMLElement {
    const { evento, onVerDetalhes, onAtivar, onEncerrar } = options;
    const status = STATUS_CONFIG[evento.status] ?? STATUS_CONFIG.DRAFT;

    const card = document.createElement('div');
    card.className =
        'p-5 rounded-2xl bg-arena-900 border border-arena-800 hover:border-arena-700 transition flex flex-col gap-4';

    // ── Topo: nome + status ──
    const topo = document.createElement('div');
    topo.className = 'flex items-start justify-between gap-3';
    topo.innerHTML = `
    <div class="flex flex-col min-w-0 flex-1">
      <h3 class="text-lg font-bold text-arena-100 truncate">${evento.name}</h3>
      ${evento.description ? `<p class="text-xs text-arena-300 mt-0.5 truncate">${evento.description}</p>` : ''}
    </div>
    <div class="flex items-center gap-2 flex-shrink-0">
      <span class="w-2 h-2 rounded-full ${status.dot}"></span>
      <span class="text-xs font-bold uppercase tracking-wider ${status.color}">${status.label}</span>
    </div>
  `;

    // ── Meio: números ──
    const numeros = document.createElement('div');
    numeros.className = 'flex items-center gap-4 text-xs text-arena-300';
    numeros.innerHTML = `
    <span>👥 <strong class="text-arena-100">${evento.totalGladiators}</strong> ${evento.totalGladiators === 1 ? 'gladiador' : 'gladiadores'}</span>
    <span>🗳️ <strong class="text-trofeu-500">${evento.totalVotes.toLocaleString('pt-BR')}</strong> votos</span>
  `;

    // ── Datas e vencedor ──
    const info = document.createElement('div');
    info.className = 'flex flex-col gap-1 text-xs text-arena-300 border-t border-arena-800 pt-3';
    if (evento.finishedAt) {
        info.innerHTML += `
      <div class="flex justify-between">
        <span>Encerrado em</span>
        <strong class="text-arena-100">${formatDate(evento.finishedAt)}</strong>
      </div>
    `;
    } else {
        info.innerHTML += `
      <div class="flex justify-between">
        <span>Criado em</span>
        <strong class="text-arena-100">${formatDate(evento.createdAt)}</strong>
      </div>
    `;
    }
    if (evento.winnerStageName) {
        info.innerHTML += `
      <div class="flex justify-between">
        <span>🏆 Vencedor</span>
        <strong class="text-trofeu-500">${evento.winnerStageName}</strong>
      </div>
    `;
    }

    // ── Ações ──
    const acoes = document.createElement('div');
    acoes.className = 'flex flex-wrap gap-2';

    const criarBotao = (label: string, variant: 'primary' | 'secondary' | 'danger', onClick: () => void) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
            variant === 'primary'
                ? 'px-3 py-1.5 rounded-lg bg-sangue-500 hover:bg-sangue-600 text-white text-xs font-semibold transition'
                : variant === 'danger'
                    ? 'px-3 py-1.5 rounded-lg bg-erro-500 hover:bg-red-600 text-white text-xs font-semibold transition'
                    : 'px-3 py-1.5 rounded-lg bg-arena-800 hover:bg-arena-700 text-arena-100 text-xs font-semibold transition';
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
    };

    acoes.appendChild(criarBotao('Ver detalhes', 'secondary', () => onVerDetalhes(evento)));

    if (evento.status === 'DRAFT') {
        acoes.appendChild(criarBotao('Ativar', 'primary', () => onAtivar(evento)));
    }
    if (evento.status === 'ACTIVE') {
        acoes.appendChild(criarBotao('Encerrar', 'danger', () => onEncerrar(evento)));
    }

    card.appendChild(topo);
    card.appendChild(numeros);
    card.appendChild(info);
    card.appendChild(acoes);

    return card;
}