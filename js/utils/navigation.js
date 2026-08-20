/**
 * utils/navigation.js
 * ================================
 * Управление навигацией между разделами приложения.
 */

import * as dashboard from '../pages/dashboard.js';
import * as clients from '../pages/clients.js';
import * as calendar from '../pages/calendar.js';
import * as trainings from '../pages/trainings.js';
import * as payments from '../pages/payments.js';
import * as subscriptions from '../pages/subscriptions.js';
import * as reminders from '../pages/reminders.js';
import * as settings from '../pages/settings.js';
import * as more from '../pages/more.js';
import * as exerciseDirectory from '../pages/exerciseDirectory.js';
import * as programTemplates from '../pages/programTemplates.js';
import * as clientProfile from '../pages/clientProfile.js';
import { updateMobileNotificationsBadge } from './mobileNotifications.js';
import { initScene, setScenePage } from '../visual/scene.js';
import { initPointerGlow } from '../visual/pointerGlow.js';

const DEFAULT_PAGE = 'dashboard';
let currentClientProfileId = null;
let currentClientProfileTab = 'overview';
let currentRouteKey = null;

const HASH_TO_PAGE = {
    dashboard: 'dashboard',
    clients: 'clients',
    'client-profile': 'client-profile',
    calendar: 'calendar',
    workouts: 'trainings',
    trainings: 'trainings',
    'exercise-directory': 'exercise-directory',
    'program-templates': 'program-templates',
    payments: 'payments',
    subscriptions: 'subscriptions',
    stats: 'statistics',
    statistics: 'statistics',
    reminders: 'reminders',
    settings: 'settings',
    more: 'more'
};

const PAGE_TO_HASH = {
    dashboard: 'dashboard',
    clients: 'clients',
    'client-profile': 'clients',
    calendar: 'calendar',
    trainings: 'trainings',
    'exercise-directory': 'exercise-directory',
    'program-templates': 'program-templates',
    payments: 'payments',
    subscriptions: 'subscriptions',
    statistics: 'statistics',
    reminders: 'reminders',
    settings: 'settings',
    more: 'more'
};

const MORE_NAV_PAGES = ['more', 'trainings', 'exercise-directory', 'program-templates', 'payments', 'statistics', 'reminders', 'settings'];

export function navigateToPage(pageName, options = {}) {
    const { updateHash = true } = options;
    const normalizedPage = normalizePageName(pageName);
    const nextRouteKey = getRouteKey(normalizedPage);
    const shouldResetScroll = currentRouteKey !== nextRouteKey;
    const pages = document.querySelectorAll('.page');
    const menuItems = document.querySelectorAll('.menu-item');
    const mobileNavItems = document.querySelectorAll('.mobile-nav__item[data-page]');
    const mobileMoreToggle = document.getElementById('mobile-more-toggle');

    pages.forEach(page => page.classList.remove('page--active'));
    menuItems.forEach(item => item.classList.remove('menu-item--active'));
    mobileNavItems.forEach(item => item.classList.remove('mobile-nav__item--active'));

    const activePage = document.getElementById(`${normalizedPage}-page`);
    if (activePage) {
        activePage.classList.add('page--active');
    }

    const activeMenuPage = normalizedPage === 'client-profile' ? 'clients' : normalizedPage;
    const activeMenuItem = document.querySelector(`.menu-item[data-page="${activeMenuPage}"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('menu-item--active');
    }

    const activeMobileItem = document.querySelector(`.mobile-nav [data-page="${activeMenuPage}"]`);
    if (activeMobileItem) {
        activeMobileItem.classList.add('mobile-nav__item--active');
    }

    if (mobileMoreToggle) {
        mobileMoreToggle.classList.toggle('mobile-nav__item--active', MORE_NAV_PAGES.includes(activeMenuPage));
    }

    updateMobileNotificationsBadge();
    setScenePage(normalizedPage);

    if (updateHash) {
        updateLocationHash(normalizedPage);
    }

    switch (normalizedPage) {
        case 'dashboard':
            dashboard.renderDashboard();
            break;
        case 'clients':
            clients.renderClients();
            break;
        case 'calendar':
            calendar.renderCalendar();
            break;
        case 'client-profile':
            clientProfile.renderClientProfile(currentClientProfileId, currentClientProfileTab);
            break;
        case 'trainings':
            trainings.renderTrainings();
            break;
        case 'exercise-directory':
            exerciseDirectory.renderExerciseDirectory();
            break;
        case 'program-templates':
            programTemplates.renderProgramTemplates();
            break;
        case 'payments':
            payments.renderPayments();
            break;
        case 'subscriptions':
            subscriptions.renderSubscriptions();
            break;
        case 'reminders':
            reminders.renderReminders();
            break;
        case 'statistics':
            break;
        case 'settings':
            settings.renderSettings();
            break;
        case 'more':
            more.renderMore();
            break;
        default:
            console.warn(`Неизвестная страница: ${normalizedPage}`);
    }

    if (shouldResetScroll) {
        currentRouteKey = nextRouteKey;
        requestAnimationFrame(resetPageScroll);
    }
}

export function initNavigation() {
    initScene();
    initPointerGlow();

    const menuItems = document.querySelectorAll('.menu-item');
    const sidebar = document.querySelector('.sidebar');
    const menuToggle = document.querySelector('.sidebar__toggle');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav [data-page]:not(#mobile-more-toggle)');
    const mobileMoreToggle = document.getElementById('mobile-more-toggle');

    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navigateToPage(item.getAttribute('data-page'));
            closeMobileMenu();
        });
    });

    mobileNavLinks.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navigateToPage(item.getAttribute('data-page'));
            closeMobileMenu();
        });
    });

    if (mobileMoreToggle) {
        mobileMoreToggle.addEventListener('click', (e) => {
            e.preventDefault();
            navigateToPage('more');
            closeMobileMenu();
        });
    }

    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = sidebar.classList.toggle('sidebar--open');
            menuToggle.setAttribute('aria-expanded', String(isOpen));
            menuToggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
        });

        document.addEventListener('click', (e) => {
            if (sidebar.classList.contains('sidebar--open') && !sidebar.contains(e.target)) {
                closeMobileMenu();
            }
        });
    }

    window.addEventListener('hashchange', () => {
        navigateToPage(getPageFromHash(), { updateHash: false });
        closeMobileMenu();
    });

    navigateToPage(getPageFromHash(), { updateHash: !window.location.hash });
}

export function getCurrentPage() {
    const activePage = document.querySelector('.page--active');
    return activePage ? activePage.id.replace('-page', '') : null;
}

function closeMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    const menuToggle = document.querySelector('.sidebar__toggle');

    if (!sidebar || !menuToggle) {
        return;
    }

    sidebar.classList.remove('sidebar--open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
}

function resetPageScroll() {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        mainContent.scrollTop = 0;
        mainContent.scrollLeft = 0;
    }

    const activePage = document.querySelector('.page--active');
    if (activePage) {
        activePage.scrollTop = 0;
        activePage.scrollLeft = 0;
    }
}

function getRouteKey(pageName) {
    if (pageName === 'client-profile' && currentClientProfileId) {
        return `${pageName}:${currentClientProfileId}`;
    }

    return pageName;
}

function getPageFromHash() {
    const hash = window.location.hash.replace('#', '').trim();
    const clientMatch = hash.match(/^client-(\d+)(?:\?tab=([a-z-]+))?$/);

    if (clientMatch) {
        currentClientProfileId = Number(clientMatch[1]);
        currentClientProfileTab = clientMatch[2] || 'overview';
        return 'client-profile';
    }

    currentClientProfileId = null;
    currentClientProfileTab = 'overview';
    return normalizePageName(hash);
}

function normalizePageName(pageName) {
    return HASH_TO_PAGE[pageName] || DEFAULT_PAGE;
}

function updateLocationHash(pageName) {
    const nextHash = `#${PAGE_TO_HASH[pageName] || pageName}`;

    if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
    }
}
