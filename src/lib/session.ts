import type { LoginResponse, TokenPayload, UserRole } from './type';
import { decodeToken } from './jwt';

const KEY_TOKEN = 'auth_token';
const KEY_USER = 'auth_user';

export interface LoggedUser {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    expiresAt: number;
}

export const session = {
    setAuth(login: LoginResponse): void {
        sessionStorage.setItem(KEY_TOKEN, login.token);

        const payload = decodeToken(login.token);
        if (!payload) {
            session.clear();
            throw new Error('Token inválido recebido do servidor');
        }

        const user: LoggedUser = {
            id: payload.nameid,
            name: payload.unique_name,
            email: payload.email,
            role: payload.role,
            expiresAt: payload.exp * 1000,
        };

        sessionStorage.setItem(KEY_USER, JSON.stringify(user));
    },

    getToken(): string | null {
        return sessionStorage.getItem(KEY_TOKEN);
    },

    getUser(): LoggedUser | null {
        const raw = sessionStorage.getItem(KEY_USER);
        if (!raw) return null;

        try {
            return JSON.parse(raw) as LoggedUser;
        } catch {
            session.clear();
            return null;
        }
    },

    isLoggedIn(): boolean {
        const token = session.getToken();
        const user = session.getUser();
        if (!token || !user) return false;
        return Date.now() < user.expiresAt;
    },

    isPlataforma(): boolean {
        const user = session.getUser();
        return user?.role === 'Plataforma';
    },

    isAdmin(): boolean {
        const user = session.getUser();
        return user?.role === 'Admin' || user?.role === 'Plataforma';
    },

    clear(): void {
        sessionStorage.removeItem(KEY_TOKEN);
        sessionStorage.removeItem(KEY_USER);
    },
};