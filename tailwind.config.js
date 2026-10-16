/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                arena: {
                    950: '#0B0B0F',
                    900: '#111318',
                    800: '#1A1D24',
                    700: '#252932',
                    500: '#6B7280',
                    400: '#9CA3AF',   // ← NOVO — cinza médio-claro
                    300: '#D1D5DB',   // ← NOVO — cinza claro
                    100: '#F5F5F5',
                },
                sangue: {
                    400: '#FB7185',
                    500: '#E11D48',
                    600: '#BE123C',
                },
                trofeu: {
                    400: '#FBBF24',
                    500: '#F59E0B',
                    600: '#D97706',
                },
                sucesso: {
                    500: '#10B981',
                },
                erro: {
                    500: '#EF4444',
                },
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
            },
        },
    },
    plugins: [],
}