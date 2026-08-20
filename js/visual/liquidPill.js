/**
 * visual/liquidPill.js
 * ================================
 * Подложка, перетекающая между пунктами сегмента, со сплющиванием
 * в момент перелёта. Работает с разметкой:
 *
 *   <div class="segment" data-...>
 *     <span class="segment__pill"></span>
 *     <button class="segment__item" aria-selected="true">…</button>
 *   </div>
 */

const PAD = 5;

export function syncPill(segment, { animate = false } = {}) {
    if (!segment) {
        return;
    }

    const pill = segment.querySelector('.segment__pill');
    const items = [...segment.querySelectorAll('.segment__item')];
    const active = items.find(item => item.getAttribute('aria-selected') === 'true') || items[0];

    if (!pill || !active) {
        return;
    }

    const itemRect = active.getBoundingClientRect();
    const rootRect = segment.getBoundingClientRect();

    if (!animate) {
        pill.style.transition = 'none';
    }

    pill.style.width = `${itemRect.width}px`;
    pill.style.transform = `translateX(${itemRect.left - rootRect.left - PAD}px)`;

    if (!animate) {
        requestAnimationFrame(() => {
            pill.style.transition = '';
        });
        return;
    }

    pill.classList.remove('is-moving');
    void pill.offsetWidth;
    pill.classList.add('is-moving');
}

export function selectSegmentItem(segment, item) {
    [...segment.querySelectorAll('.segment__item')].forEach(button => {
        button.setAttribute('aria-selected', String(button === item));
    });

    syncPill(segment, { animate: true });
}
