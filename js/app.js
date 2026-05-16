/**
 * app.js
 * Entry point for FIT-CRM.
 */

import * as initializeData from './storage/initializeData.js';
import { runDataMigrations } from './utils/dataMigrations.js';
import * as navigation from './utils/navigation.js';
import * as events from './utils/events.js';
import * as auth from './utils/auth.js';

let crmInitialized = false;
let authMode = 'login';

document.addEventListener('DOMContentLoaded', main);

async function main() {
    try {
        bindAuthScreen();

        if (auth.getToken()) {
            await auth.getCurrentUser();
            showCrm();
            startCrm();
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

    initializeData.initializeAppData();
    runDataMigrations();
    navigation.initNavigation();
    events.initEventListeners();
    bindLogout();
    crmInitialized = true;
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
        startCrm();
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

function showCrm() {
    document.getElementById('auth-screen')?.setAttribute('hidden', '');
    document.getElementById('app-layout')?.removeAttribute('hidden');
    document.getElementById('mobile-nav')?.removeAttribute('hidden');
}

function showAuthScreen(message = '') {
    document.getElementById('app-layout')?.setAttribute('hidden', '');
    document.getElementById('mobile-nav')?.setAttribute('hidden', '');
    document.getElementById('auth-screen')?.removeAttribute('hidden');
    setAuthMode('login');
    setAuthError(message);
}

function setAuthError(message) {
    const errorElement = document.getElementById('auth-error');

    if (errorElement) {
        errorElement.textContent = message;
    }
}
