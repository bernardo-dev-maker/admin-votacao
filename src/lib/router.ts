// ============================================================
// Router simples com suporte a parâmetros
// ------------------------------------------------------------
// register('/eventos', handler)
// register('/eventos/:id', handler)
//
// O handler recebe um objeto `params`.
// Ex: rota '/eventos/abc-123' → params = { id: 'abc-123' }
// ============================================================

export type RouteHandler = (params: Record<string, string>) => void;

interface RouteEntry {
    segments: string[];
    handler: RouteHandler;
}

const routes: RouteEntry[] = [];

function normalizarPath(path: string): string {
    let p = path.startsWith('/') ? path : '/' + path;
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p;
}

export function register(path: string, handler: RouteHandler): void {
    const normalized = normalizarPath(path);
    const segments = normalized.split('/').filter((s) => s !== '');
    routes.push({ segments, handler });
}

export function navigate(path: string): void {
    window.location.hash = path;
}

function renderCurrentRoute(): void {
    const hash = window.location.hash.replace(/^#/, '') || '/';
    const normalized = normalizarPath(hash);
    const hashSegments = normalized.split('/').filter((s) => s !== '');

    for (const route of routes) {
        if (route.segments.length !== hashSegments.length) continue;

        const params: Record<string, string> = {};
        let match = true;

        for (let i = 0; i < route.segments.length; i++) {
            const routeSeg = route.segments[i];
            const hashSeg = hashSegments[i];

            if (routeSeg.startsWith(':')) {
                params[routeSeg.slice(1)] = decodeURIComponent(hashSeg);
            } else if (routeSeg !== hashSeg) {
                match = false;
                break;
            }
        }

        if (match) {
            route.handler(params);
            return;
        }
    }

    if (normalized !== '/') {
        navigate('/');
    }
}

export function startRouter(): void {
    window.addEventListener('hashchange', renderCurrentRoute);
    renderCurrentRoute();
}