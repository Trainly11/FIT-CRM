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
let pendingVerificationEmail = '';

document.addEventListener('DOMContentLoaded', main);

async function main() {
    try {
        setAuthUiState(false);
        bindAuthScreen();
        bindAuthRequired();
        bindVerifyEmailRoute();

        if (isVerifyEmailRoute()) {
            await handleVerifyEmailRoute();
            return;
        }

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

    document.getElementById('auth-resend-verification')?.addEventListener('click', handleResendVerification);
    document.getElementById('verify-email-login-btn')?.addEventListener('click', () => {
        history.replaceState(null, '', '#dashboard');
        showAuthScreen('Email подтверждён. Теперь войдите в аккаунт.');
    });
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
        const result = authMode === 'register'
            ? await auth.register(formData.get('email'), formData.get('password'), formData.get('name'))
            : await auth.login(formData.get('email'), formData.get('password'));

        if (result?.emailVerificationRequired) {
            pendingVerificationEmail = result.email || String(formData.get('email') || '').trim();
            showVerificationNotice(result.message || 'Подтвердите email, чтобы войти в CRM.');
            form.reset();
            return;
        }

        form.reset();
        hideVerificationNotice();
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

async function handleResendVerification() {
    if (!pendingVerificationEmail) {
        showVerificationNotice('Введите email и пароль ещё раз, чтобы повторно отправить письмо.', true);
        return;
    }

    const button = document.getElementById('auth-resend-verification');
    const errorElement = document.getElementById('auth-verification-error');

    if (button) {
        button.disabled = true;
        button.textContent = 'Отправляем...';
    }

    if (errorElement) {
        errorElement.textContent = '';
    }

    try {
        const result = await auth.resendVerification(pendingVerificationEmail);
        showVerificationNotice(result.message || 'Письмо отправлено повторно.');
    } catch (error) {
        showVerificationNotice(error.message || 'Не удалось отправить письмо повторно.', true);
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = 'Отправить письмо повторно';
        }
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
    hideVerificationNotice();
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
    document.getElementById('verify-email-screen')?.setAttribute('hidden', '');
    document.getElementById('app-layout')?.removeAttribute('hidden');
    document.getElementById('mobile-nav')?.removeAttribute('hidden');
}

function showAuthScreen(message = '') {
    setAuthUiState(false);
    closeTransientUi();
    resetCrmViewState();
    document.getElementById('app-layout')?.setAttribute('hidden', '');
    document.getElementById('mobile-nav')?.setAttribute('hidden', '');
    document.getElementById('verify-email-screen')?.setAttribute('hidden', '');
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

function bindVerifyEmailRoute() {
    window.addEventListener('hashchange', () => {
        if (isVerifyEmailRoute()) {
            handleVerifyEmailRoute();
        }
    });
}

async function handleVerifyEmailRoute() {
    const token = getVerifyEmailToken();

    auth.logout();
    setAuthUiState(false);
    closeTransientUi();
    document.getElementById('app-layout')?.setAttribute('hidden', '');
    document.getElementById('mobile-nav')?.setAttribute('hidden', '');
    document.getElementById('auth-screen')?.setAttribute('hidden', '');
    document.getElementById('verify-email-screen')?.removeAttribute('hidden');
    setVerifyEmailStatus('Подтверждаем email...', false, false);

    if (!token) {
        setVerifyEmailStatus('Ссылка подтверждения некорректна или устарела.', true);
        return;
    }

    try {
        const result = await auth.verifyEmail(token);
        setVerifyEmailStatus(result.message || 'Email подтверждён. Теперь вы можете войти.', false);
    } catch (error) {
        setVerifyEmailStatus(error.message || 'Не удалось подтвердить email.', true);
    }
}

function isVerifyEmailRoute() {
    return window.location.hash.startsWith('#verify-email');
}

function getVerifyEmailToken() {
    const hash = window.location.hash.replace(/^#/, '');
    const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
    return new URLSearchParams(query).get('token') || '';
}

function setVerifyEmailStatus(message, isError = false, showButton = true) {
    const status = document.getElementById('verify-email-status');
    const button = document.getElementById('verify-email-login-btn');

    if (status) {
        status.textContent = message;
        status.classList.toggle('auth-form__error', isError);
    }

    if (button) {
        button.hidden = !showButton;
    }
}

function showVerificationNotice(message, isError = false) {
    const notice = document.getElementById('auth-verification-notice');
    const messageElement = document.getElementById('auth-verification-message');
    const errorElement = document.getElementById('auth-verification-error');

    if (notice) {
        notice.hidden = false;
    }

    if (messageElement) {
        messageElement.textContent = isError ? 'Подтвердите email, чтобы войти в CRM.' : message;
    }

    if (errorElement) {
        errorElement.textContent = isError ? message : '';
    }

    setAuthError('');
}

function hideVerificationNotice() {
    pendingVerificationEmail = '';
    document.getElementById('auth-verification-notice')?.setAttribute('hidden', '');
    const errorElement = document.getElementById('auth-verification-error');

    if (errorElement) {
        errorElement.textContent = '';
    }
}
