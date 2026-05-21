/**
 * app.js
 * Entry point for FIT-CRM.
 */

import { runDataMigrations } from './utils/dataMigrations.js';
import * as navigation from './utils/navigation.js';
import * as events from './utils/events.js';
import * as auth from './utils/auth.js';
import { crmApi } from './api/index.js';
import { initReminderReadStateSync, refreshReminderReadState } from './utils/reminderSync.js';
import { maybeShowOnboarding } from './utils/onboarding.js';

let crmInitialized = false;
let authMode = 'login';
let shellTouchStartY = 0;

document.addEventListener('DOMContentLoaded', main);

async function main() {
    try {
        setAuthUiState(false);
        bindAuthScreen();
        bindAuthRequired();

        if (auth.getToken()) {
            await auth.getCurrentUser();
            showCrm();
            const settings = await prepareCrmData();
            startCrm();
            refreshReminderReadState({ force: true });
            maybeShowOnboarding(settings);
            return;
        }

        showAuthScreen();
    } catch (error) {
        console.error('Error initializing app:', error);
        auth.logout();
        showAuthScreen('Сессия истекла. Войдите снова.');
    }
}

function startCrm() {
    if (crmInitialized) {
        return;
    }

    navigation.initNavigation();
    events.initEventListeners();
    initReminderReadStateSync();
    bindMobileShellScrollGuard();
    bindLogout();
    crmInitialized = true;
}

async function prepareCrmData() {
    runDataMigrations();
    return crmApi.getSettings().catch(error => {
        console.warn('getSettings failed:', error);
        return null;
    });
}

function bindAuthScreen() {
    const authScreen = document.getElementById('auth-screen');
    const form = document.getElementById('auth-form');

    if (!authScreen || !form) {
        return;
    }

    authScreen.querySelectorAll('[data-auth-mode]').forEach(button => {
        button.addEventListener('click', () => {
            setAuthMode(button.dataset.authMode);
        });
    });

    form.addEventListener('submit', handleAuthSubmit);
}

function bindAuthRequired() {
    document.addEventListener('auth-required', () => {
        auth.logout();
        showAuthScreen('Сессия истекла. Войдите снова.');
    });
}

async function handleAuthSubmit(event) {
    event.preventDefault();

    const form = event.target;
    const submitButton = document.getElementById('auth-submit');
    const formData = new FormData(form);

    setAuthError('');
    submitButton.disabled = true;

    try {
        if (authMode === 'register') {
            await auth.register(formData.get('email'), formData.get('password'), formData.get('name'));
        } else {
            await auth.login(formData.get('email'), formData.get('password'));
        }

        form.reset();
        showCrm();
        const settings = await prepareCrmData();
        startCrm();
        navigation.navigateToPage('dashboard');
        refreshReminderReadState({ force: true });
        maybeShowOnboarding(settings);
    } catch (error) {
        setAuthError(error.message || 'Не удалось выполнить вход');
    } finally {
        submitButton.disabled = false;
    }
}

function setAuthMode(nextMode) {
    authMode = nextMode === 'register' ? 'register' : 'login';

    document.querySelectorAll('[data-auth-mode]').forEach(button => {
        button.classList.toggle('auth-card__tab--active', button.dataset.authMode === authMode);
    });

    const nameField = document.querySelector('[data-auth-name-field]');
    const submitButton = document.getElementById('auth-submit');
    const passwordInput = document.getElementById('auth-password');

    if (nameField) {
        nameField.hidden = authMode !== 'register';
    }

    if (submitButton) {
        submitButton.textContent = authMode === 'register' ? 'Создать аккаунт' : 'Войти';
    }

    if (passwordInput) {
        passwordInput.autocomplete = authMode === 'register' ? 'new-password' : 'current-password';
    }

    setAuthError('');
}

function bindLogout() {
    document.addEventListener('click', event => {
        if (!event.target.closest('[data-auth-logout]')) {
            return;
        }

        auth.logout();
        showAuthScreen();
    });
}

function bindMobileShellScrollGuard() {
    const mainContent = document.querySelector('.main-content');

    if (!mainContent) {
        return;
    }

    document.addEventListener('touchstart', event => {
        shellTouchStartY = event.touches[0]?.clientY || 0;
    }, { passive: true });

    document.addEventListener('touchmove', event => {
        if (!document.body.classList.contains('crm-active')) {
            return;
        }

        if (document.body.classList.contains('modal-open') || event.target.closest('.modal-overlay')) {
            return;
        }

        if (!window.matchMedia('(max-width: 768px)').matches) {
            return;
        }

        if (event.target.closest('.main-content')) {
            return;
        }

        const currentY = event.touches[0]?.clientY || 0;
        const isPullingDown = currentY > shellTouchStartY;

        if (isPullingDown && mainContent.scrollTop <= 0) {
            event.preventDefault();
        }
    }, { passive: false });
}

function showCrm() {
    setAuthUiState(true);
    document.getElementById('auth-screen')?.setAttribute('hidden', '');
    document.getElementById('app-layout')?.removeAttribute('hidden');
    document.getElementById('mobile-nav')?.removeAttribute('hidden');
}

function showAuthScreen(message = '') {
    setAuthUiState(false);
    closeTransientUi();
    resetCrmViewState();
    document.getElementById('app-layout')?.setAttribute('hidden', '');
    document.getElementById('mobile-nav')?.setAttribute('hidden', '');
    document.getElementById('auth-screen')?.removeAttribute('hidden');
    document.getElementById('auth-form')?.reset();
    setAuthMode('login');
    setAuthError(message);
}

function setAuthUiState(isAuthenticated) {
    document.body.classList.toggle('crm-active', isAuthenticated);
    document.body.classList.toggle('auth-active', !isAuthenticated);
}

function closeTransientUi() {
    document.body.classList.remove('modal-open');
    document.body.style.top = '';

    document.querySelector('.sidebar')?.classList.remove('sidebar--open');
    document.querySelector('.sidebar__toggle')?.setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.classList.remove('modal-overlay--active');
    });
}

function resetCrmViewState() {
    if (window.location.hash && window.location.hash !== '#dashboard') {
        history.replaceState(null, '', '#dashboard');
    }

    document.dispatchEvent(new CustomEvent('crm-state-reset'));

    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('page--active');
    });

    document.querySelectorAll('.menu-item, .mobile-nav__item').forEach(item => {
        item.classList.remove('menu-item--active', 'mobile-nav__item--active');
    });
}

function setAuthError(message) {
    const errorElement = document.getElementById('auth-error');

    if (errorElement) {
        errorElement.textContent = message;
    }
}
