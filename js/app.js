/**
 * app.js
 * Entry point for Trainly.
 */

import { runDataMigrations } from './utils/dataMigrations.js';
import * as navigation from './utils/navigation.js';
import * as events from './utils/events.js';
import * as auth from './utils/auth.js';
import { crmApi } from './api/index.js';
import { initReminderReadStateSync, refreshReminderReadState } from './utils/reminderSync.js';
import { maybeShowOnboarding } from './utils/onboarding.js';
import { getFriendlyErrorMessage, setStatusMessage } from './utils/messages.js';
import { replaceIconPlaceholders } from './utils/uiIcons.js';
import { initScene, setSceneFocus } from './visual/scene.js';

let crmInitialized = false;
let authMode = 'login';
let shellTouchStartY = 0;
let pendingVerificationEmail = '';

document.addEventListener('DOMContentLoaded', main);

// Если что-то пойдёт не так, прелоадер всё равно уйдёт
setTimeout(hidePreloader, 8000);

function hidePreloader() {
    document.getElementById('app-preloader')?.classList.add('preloader--done');
}

async function main() {
    try {
        setAuthUiState(false);
        // сцена нужна уже на экране входа, а не только после логина
        initScene();
        replaceIconPlaceholders();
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
            hidePreloader();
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
        showAuthScreen('Email успешно подтверждён. Теперь можно войти.', 'success');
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
            const message = authMode === 'register'
                ? 'Мы отправили письмо для подтверждения email.'
                : 'Подтвердите email, чтобы войти.';
            showVerificationNotice(message, 'info');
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
        console.error('Auth submit failed:', error);
        const fallback = authMode === 'register'
            ? 'Не удалось зарегистрироваться. Проверьте данные и попробуйте ещё раз.'
            : 'Неверный email или пароль.';
        const friendlyMessage = getFriendlyErrorMessage(error, fallback);

        if (isEmailVerificationMessage(friendlyMessage)) {
            pendingVerificationEmail = String(formData.get('email') || '').trim();
            showVerificationNotice('Подтвердите email, чтобы войти в Trainly.', 'info');
        } else {
            setAuthError(friendlyMessage);
        }
    } finally {
        submitButton.disabled = false;
    }
}

async function handleResendVerification() {
    if (!pendingVerificationEmail) {
        showVerificationNotice('Введите email и пароль ещё раз, чтобы повторно отправить письмо.', 'error');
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
        await auth.resendVerification(pendingVerificationEmail);
        showVerificationNotice('Письмо отправлено повторно.', 'success');
    } catch (error) {
        console.error('Resend verification failed:', error);
        showVerificationNotice(getFriendlyErrorMessage(error, 'Не удалось отправить письмо. Попробуйте позже.'), 'error');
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
    setSceneFocus('app');
    document.getElementById('auth-screen')?.setAttribute('hidden', '');
    document.getElementById('verify-email-screen')?.setAttribute('hidden', '');
    document.getElementById('app-layout')?.removeAttribute('hidden');
    document.getElementById('mobile-nav')?.removeAttribute('hidden');
}

function showAuthScreen(message = '', messageType = 'error') {
    setAuthUiState(false);
    setSceneFocus('auth');
    closeTransientUi();
    resetCrmViewState();
    document.getElementById('app-layout')?.setAttribute('hidden', '');
    document.getElementById('mobile-nav')?.setAttribute('hidden', '');
    document.getElementById('verify-email-screen')?.setAttribute('hidden', '');
    document.getElementById('auth-screen')?.removeAttribute('hidden');
    document.getElementById('auth-form')?.reset();
    setAuthMode('login');
    setAuthMessage(message, messageType);
    hidePreloader();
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
    setAuthMessage(message, 'error');
}

function setAuthMessage(message, type = 'error') {
    const errorElement = document.getElementById('auth-error');

    if (errorElement) {
        setStatusMessage(errorElement, message, type, 'auth-form__status');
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
    setVerifyEmailStatus('Подтверждаем email...', 'loading', false);

    if (!token) {
        setVerifyEmailStatus('Ссылка подтверждения недействительна или устарела.', 'error');
        return;
    }

    try {
        await auth.verifyEmail(token);
        setVerifyEmailStatus('Email успешно подтверждён. Теперь можно войти.', 'success');
    } catch (error) {
        console.error('Verify email failed:', error);
        setVerifyEmailStatus(getFriendlyErrorMessage(error, 'Ссылка подтверждения недействительна или устарела.'), 'error');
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

function setVerifyEmailStatus(message, type = 'info', showButton = true) {
    const status = document.getElementById('verify-email-status');
    const button = document.getElementById('verify-email-login-btn');

    if (status) {
        setStatusMessage(status, message, type, 'auth-form__status');
    }

    if (button) {
        button.hidden = !showButton;
    }
}

function showVerificationNotice(message, type = 'info') {
    const notice = document.getElementById('auth-verification-notice');
    const messageElement = document.getElementById('auth-verification-message');
    const errorElement = document.getElementById('auth-verification-error');
    const isError = type === 'error';

    if (notice) {
        notice.hidden = false;
        notice.classList.toggle('auth-verification-notice--success', type === 'success');
        notice.classList.toggle('auth-verification-notice--error', isError);
        notice.classList.toggle('auth-verification-notice--info', type === 'info' || type === 'loading');
    }

    if (messageElement) {
        messageElement.textContent = isError ? 'Подтвердите email, чтобы войти в Trainly.' : message;
    }

    if (errorElement) {
        errorElement.textContent = isError ? message : '';
    }

    setAuthError('');
}

function hideVerificationNotice() {
    pendingVerificationEmail = '';
    const notice = document.getElementById('auth-verification-notice');
    notice?.setAttribute('hidden', '');
    notice?.classList.remove(
        'auth-verification-notice--success',
        'auth-verification-notice--error',
        'auth-verification-notice--info'
    );
    const errorElement = document.getElementById('auth-verification-error');

    if (errorElement) {
        errorElement.textContent = '';
    }
}

function isEmailVerificationMessage(message) {
    return /^Подтвердите email/i.test(String(message || '').trim());
}
