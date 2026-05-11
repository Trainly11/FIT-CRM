/**
 * utils/navigation.js
 * ================================
 * Управление навигацией между страницами/вкладками.
 * Отвечает за переключение видимости секций и обновление активного пункта меню.
 * 
 * Экспортируемые функции:
 * - navigateToPage(pageName)
 * - initNavigation()
 */

import * as dashboard from '../pages/dashboard.js';
import * as clients from '../pages/clients.js';
import * as trainings from '../pages/trainings.js';
import * as payments from '../pages/payments.js';

// Переключиться на указанную страницу
export function navigateToPage(pageName) {
    // Получить все страницы и пункты меню
    const pages = document.querySelectorAll('.page');
    const menuItems = document.querySelectorAll('.menu-item');

    // Скрыть все страницы и убрать активный класс
    pages.forEach(page => page.classList.remove('page--active'));
    menuItems.forEach(item => item.classList.remove('menu-item--active'));

    // Показать нужную страницу
    const pageId = `${pageName}-page`;
    const activePage = document.getElementById(pageId);
    if (activePage) {
        activePage.classList.add('page--active');
    }

    // Установить активный пункт меню
    const activeMenuItem = document.querySelector(`.menu-item[data-page="${pageName}"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('menu-item--active');
    }

    // Вызвать функцию отрисовки соответствующей страницы
    switch (pageName) {
        case 'dashboard':
            dashboard.renderDashboard();
            break;
        case 'clients':
            clients.renderClients();
            break;
        case 'trainings':
            trainings.renderTrainings();
            break;
        case 'payments':
            payments.renderPayments();
            break;
        case 'subscriptions':
        case 'statistics':
        case 'reminders':
        case 'settings':
            break;
        default:
            console.warn(`Неизвестная страница: ${pageName}`);
    }

    console.log(`Navigated to: ${pageName}`);
}

// Инициализировать навигацию (привязать обработчики к пунктам меню)
export function initNavigation() {
    const menuItems = document.querySelectorAll('.menu-item');
    const sidebar = document.querySelector('.sidebar');
    const menuToggle = document.querySelector('.sidebar__toggle');

    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const pageName = item.getAttribute('data-page');
            navigateToPage(pageName);
            closeMobileMenu();
        });
    });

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

    console.log('Navigation initialized');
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

// Получить текущую активную страницу
export function getCurrentPage() {
    const activePage = document.querySelector('.page--active');
    if (activePage) {
        return activePage.id.replace('-page', '');
    }
    return null;
}
