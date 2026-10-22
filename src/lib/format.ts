// ============================================================
// FORMATAÇÃO (datas, moeda, números)
// ============================================================

/**
 * Formata valor em Kwanzas (ex: 50000 → "50.000 Kz")
 */
export function formatKz(value: number): string {
    return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} Kz`;
}

/**
 * Formata número com separador de milhar (ex: 12500 → "12.500")
 */
export function formatNumber(value: number): string {
    return value.toLocaleString('pt-BR');
}

/**
 * Formata data (YYYY-MM-DD → DD/MM/YYYY)
 */
export function formatDate(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR');
}

/**
 * Formata data e hora (Ajustado para o fuso horário local da máquina)
 */
export function formatDateTime(iso: string | null): string {
    if (!iso) return '—';

    // Garante que o JavaScript entende o formato UTC caso venha sem o indicativo do servidor
    const isoCorrigido = iso.endsWith('Z') || iso.includes('+') || iso.includes('-', 10) ? iso : iso + 'Z';
    const d = new Date(isoCorrigido);

    return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Formata mês/ano (ex: 10/2026)
 */
export function formatMesAno(mes: number, ano: number): string {
    const m = String(mes).padStart(2, '0');
    return `${m}/${ano}`;
}

/**
 * Retorna a data de hoje em formato ISO YYYY-MM-DD (local)
 */
export function getDataLocalISO(): string {
    return new Date().toLocaleDateString('en-CA');
}