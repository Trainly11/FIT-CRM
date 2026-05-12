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
import * as clientProfile from '../pages/clientProfile.js';

const DEFAULT_PAGE = 'dashboard';
let currentClientProfileId = null;

const HASH_TO_PAGE = {
    dashboard: 'dashboard',
    clients: 'clients',
    'client-profile': 'client-profile',
    calendar: 'calendar',
    trainings: 'trainings',
    payments: 'payments',
    subscriptions: 'subscriptions',
    stats: 'statistics',
    statistics: 'statistics',
    reminders: 'reminders',
    settings: 'settings'
};

const PAGE_TO_HASH = {
    dashboard: 'dashboard',
    clients: 'clients',
    'client-profile': 'clients',
    calendar: 'calendar',
    trainings: 'trainings',
    payments: 'payments',
    subscriptions: 'subscriptions',
    statistics: 'statistics',
    reminders: 'reminders',
    settings: 'settings'
};

const MORE_NAV_PAGES = ['trainings', 'payments', 'statistics', 'reminders', 'settings'];

export function navigateToPage(pageName, options = {}) {
    const { updateHash = true } = options;
    const normalizedPage = normalizePageName(pageName);
    const pages = document.querySelectorAll('.page');
    const menuItems = document.querySelectorAll('.menu-item');
    const mobileNavItems = document.querySelectorAll('.mobile-nav__item[data-page], .mobile-nav__more-item[data-page]');
    const mobileMoreToggle = document.getElementById('mobile-more-toggle');

    pages.forEach(page => page.classList.remove('page--active'));
    menuItems.forEach(item => item.classList.remove('menu-item--active'));
    mobileNavItems.forEach(item => item.classList.remove('mobile-nav__item--active', 'mobile-nav__more-item--active'));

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
        activeMobileItem.classList.add(
            activeMobileItem.classList.contains('mobile-nav__more-item')
                ? 'mobile-nav__more-item--active'
                : 'mobile-nav__item--active'
        );
    }

    if (mobileMoreToggle) {
        mobileMoreToggle.classList.toggle('mobile-nav__item--active', MORE_NAV_PAGES.includes(activeMenuPage));
    }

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
            clientProfile.renderClientProfile(currentClientProfileId);
            break;
        case 'trainings':
            trainings.renderTrainings();
            break;
        case 'payments':
            payments.renderPayments();
            break;
        case 'subscriptions':
            subscriptions.renderSubscriptions();
            break;
        case 'statistics':
        case 'reminders':
        case 'settings':
            break;
        default:
            console.warn(`Неизвестная страница: ${normalizedPage}`);
    }
}

export function initNavigation() {
    const menuItems = document.querySelectorAll('.menu-item');
    const sidebar = document.querySelector('.sidebar');
    const menuToggle = document.querySelector('.sidebar__toggle');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav [data-page]:not(#mobile-more-toggle)');
    const mobileMoreToggle = document.getElementById('mobile-more-toggle');
    const mobileMoreMenu = document.getElementById('mobile-more-menu');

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
            closeMobileMoreMenu();
            closeMobileMenu();
        });
    });

    if (mobileMoreToggle && mobileMoreMenu) {
        mobileMoreToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = mobileMoreMenu.hidden;
            mobileMoreMenu.hidden = !isOpen;
            mobileMoreToggle.setAttribute('aria-expanded', String(isOpen));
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

            if (mobileMoreMenu && mobileMoreToggle && !mobileMoreMenu.hidden
                && !mobileMoreMenu.contains(e.target)
                && !mobileMoreToggle.contains(e.target)) {
                closeMobileMoreMenu();
            }
        });
    }

    window.addEventListener('hashchange', () => {
        navigateToPage(getPageFromHash(), { updateHash: false });
        closeMobileMenu();
        closeMobileMoreMenu();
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

function closeMobileMoreMenu() {
    const mobileMoreToggle = document.getElementById('mobile-more-toggle');
    const mobileMoreMenu = document.getElementById('mobile-more-menu');

    if (!mobileMoreToggle || !mobileMoreMenu) {
        return;
    }

    mobileMoreMenu.hidden = true;
    mobileMoreToggle.setAttribute('aria-expanded', 'false');
}

function getPageFromHash() {
    const hash = window.location.hash.replace('#', '').trim();
    const clientMatch = hash.match(/^client-(\d+)$/);

    if (clientMatch) {
        currentClientProfileId = Number(clientMatch[1]);
        return 'client-profile';
    }

    currentClientProfileId = null;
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
