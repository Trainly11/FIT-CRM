import { crmApi } from '../api/index.js';
import { getFriendlyErrorMessage } from './messages.js';

const ONBOARDING_STEPS = [
    {
        title: 'Добро пожаловать в FIT-CRM',
        text: 'Здесь можно вести клиентов, тренировки, календарь, прогресс и абонементы.'
    },
    {
        title: 'Добавьте первого клиента',
        text: 'Начните с клиента: имя, цель, контакты и заметки.'
    },
    {
        title: 'Назначьте тренировку в календарь',
        text: 'Запланируйте тренировку, чтобы видеть расписание и тренировки на сегодня.'
    },
    {
        title: 'Ведите журнал тренировок',
        text: 'После занятия фиксируйте выполненные упражнения и прогресс клиента.'
    },
    {
        title: 'Следите за прогрессом',
        text: 'Добавляйте замеры и отслеживайте динамику клиента.'
    }
];

let currentStep = 0;
let isSubmitting = false;

if (typeof document !== 'undefined') {
    document.addEventListener('auth-required', closeOnboarding);
    document.addEventListener('crm-state-reset', closeOnboarding);
}

export function maybeShowOnboarding(settings) {
    if (!settings || settings.onboardingCompleted === true) {
        return;
    }

    showOnboarding();
}

export function showOnboarding() {
    if (document.querySelector('[data-onboarding-overlay]')) {
        return;
    }

    currentStep = 0;
    isSubmitting = false;

    const overlay = document.createElement('div');
    overlay.className = 'onboarding-overlay';
    overlay.dataset.onboardingOverlay = '';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'onboarding-title');
    overlay.innerHTML = renderOnboardingStep();

    overlay.addEventListener('click', handleOnboardingClick);
    document.addEventListener('keydown', handleOnboardingKeydown);
    document.body.classList.add('modal-open');
    document.body.appendChild(overlay);
}

function handleOnboardingClick(event) {
    const action = event.target.closest('[data-onboarding-action]')?.dataset.onboardingAction;

    if (!action || isSubmitting) {
        return;
    }

    if (action === 'next') {
        currentStep = Math.min(currentStep + 1, ONBOARDING_STEPS.length - 1);
        updateOnboarding();
        return;
    }

    if (action === 'back') {
        currentStep = Math.max(currentStep - 1, 0);
        updateOnboarding();
        return;
    }

    if (action === 'skip' || action === 'finish') {
        completeOnboarding();
    }
}

function handleOnboardingKeydown(event) {
    if (event.key === 'Escape' && !isSubmitting) {
        completeOnboarding();
    }
}

async function completeOnboarding() {
    const overlay = document.querySelector('[data-onboarding-overlay]');

    if (!overlay) {
        return;
    }

    isSubmitting = true;
    setOnboardingBusy(true);
    setOnboardingError('');

    try {
        await crmApi.updateSettings({ onboardingCompleted: true });
        closeOnboarding();
    } catch (error) {
        console.error('completeOnboarding failed:', error);
        isSubmitting = false;
        setOnboardingBusy(false);
        setOnboardingError(getFriendlyErrorMessage(error, 'Не удалось сохранить настройки. Попробуйте ещё раз.'));
    }
}

function closeOnboarding() {
    const overlay = document.querySelector('[data-onboarding-overlay]');

    if (!overlay) {
        return;
    }

    overlay.removeEventListener('click', handleOnboardingClick);
    document.removeEventListener('keydown', handleOnboardingKeydown);
    overlay.remove();
    document.body.classList.remove('modal-open');
}

function updateOnboarding() {
    const overlay = document.querySelector('[data-onboarding-overlay]');

    if (!overlay) {
        return;
    }

    overlay.innerHTML = renderOnboardingStep();
}

function renderOnboardingStep() {
    const step = ONBOARDING_STEPS[currentStep];
    const isFirstStep = currentStep === 0;
    const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;

    return `
        <article class="onboarding-card">
            <div class="onboarding-card__header">
                <p class="onboarding-card__eyebrow">Быстрый старт</p>
                <button class="onboarding-card__skip" type="button" data-onboarding-action="skip">
                    Пропустить
                </button>
            </div>
            <div class="onboarding-card__progress" aria-label="Шаг ${currentStep + 1} из ${ONBOARDING_STEPS.length}">
                ${ONBOARDING_STEPS.map((_, index) => `
                    <span class="onboarding-card__dot${index === currentStep ? ' onboarding-card__dot--active' : ''}"></span>
                `).join('')}
            </div>
            <h2 class="onboarding-card__title" id="onboarding-title">${step.title}</h2>
            <p class="onboarding-card__text">${step.text}</p>
            <p class="onboarding-card__count">Шаг ${currentStep + 1} из ${ONBOARDING_STEPS.length}</p>
            <p class="onboarding-card__error" data-onboarding-error aria-live="polite"></p>
            <div class="onboarding-card__actions">
                <button class="button button--secondary" type="button" data-onboarding-action="back"${isFirstStep ? ' disabled' : ''}>
                    Назад
                </button>
                <button class="button button--primary" type="button" data-onboarding-action="${isLastStep ? 'finish' : 'next'}">
                    ${isLastStep ? 'Начать работу' : 'Далее'}
                </button>
            </div>
        </article>
    `;
}

function setOnboardingBusy(isBusy) {
    document.querySelectorAll('[data-onboarding-action]').forEach(button => {
        const action = button.dataset.onboardingAction;
        button.disabled = isBusy || (action === 'back' && currentStep === 0);
    });
}

function setOnboardingError(message) {
    const error = document.querySelector('[data-onboarding-error]');

    if (error) {
        error.textContent = message;
    }
}
