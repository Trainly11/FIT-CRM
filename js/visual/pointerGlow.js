/**
 * visual/pointerGlow.js
 * ================================
 * Блик внутри стеклянных кнопок, догоняющий курсор.
 * Одна подписка на документ, без слушателей на каждой кнопке.
 */

const SELECTOR = '.button:not(:disabled)';

export function initPointerGlow() {
    if (!window.matchMedia('(hover: hover)').matches) {
        return;
    }

    document.addEventListener('pointermove', event => {
        const target = event.target;

        if (!target || typeof target.closest !== 'function') {
            return;
        }

        const button = target.closest(SELECTOR);

        if (!button) {
            return;
        }

        const rect = button.getBoundingClientRect();
        button.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        button.style.setProperty('--my', `${event.clientY - rect.top}px`);
    }, { passive: true });
}
