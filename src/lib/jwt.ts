import type { TokenPayload } from './type';

export function decodeToken(token: string): TokenPayload | null {
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;

        const payload = parts[1];

        // Base64URL → Base64 (com padding correto)
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

        // Decodifica os bytes crus
        const raw = atob(padded);

        // Converte Latin-1 → UTF-8 (aqui está a mágica que conserta os acentos)
        const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
        const decoded = new TextDecoder('utf-8').decode(bytes);

        return JSON.parse(decoded) as TokenPayload;
    } catch {
        return null;
    }
}

export function isTokenExpired(token: string): boolean {
    const payload = decodeToken(token);
    if (!payload) return true;

    return Date.now() >= payload.exp * 1000;
}