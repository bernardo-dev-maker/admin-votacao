export function LoadingState(message = 'A carregar...'): HTMLDivElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col items-center justify-center py-16';

    wrapper.innerHTML = `
    <div class="w-10 h-10 border-4 border-arena-700 border-t-sangue-500 rounded-full animate-spin"></div>
    <p class="text-arena-500 mt-4 text-sm">${message}</p>
  `;

    return wrapper;
}