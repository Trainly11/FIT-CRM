/**
 * pages/clients.js
 * ================================
 * Логика страницы Clients (управление клиентами).
 * Отвечает за отрисовку списка клиентов, поиск, фильтрацию и CRUD операции.
 * 
 * Экспортируемые функции:
 * - renderClients()
 * - updateClientsList()
 */

import * as clientStore from '../storage/clientStore.js';
import * as clientCard from '../components/clientCard.js';

let currentFilter = 'all';
let currentSearch = '';
let isClientsPageInitialized = false;

// Отрендерить страницу Clients
export function renderClients() {
    const page = document.getElementById('clients-page');
    const clientsList = document.getElementById('clients-list');
    const searchInput = document.getElementById('search-clients-input');
    const filterButtons = page.querySelectorAll('[data-filter]');
    const addClientBtn = document.getElementById('add-client-btn');

    // Отчистить список
    clientsList.innerHTML = '';

    // Загрузить и отфильтровать клиентов
    updateClientsList();

    if (isClientsPageInitialized) {
        return;
    }

    // Привязать обработчики событий
    searchInput.addEventListener('input', handleSearch);
    
    filterButtons.forEach(btn => {
        btn.addEventListener('click', (e) => handleFilterChange(e, filterButtons));
    });

    addClientBtn.addEventListener('click', () => {
        const event = new CustomEvent('open-modal', { detail: { type: 'add-client' } });
        document.dispatchEvent(event);
    });

    // Делегирование событий для кнопок в карточках
    clientsList.addEventListener('click', handleClientCardActions);
    isClientsPageInitialized = true;
}

// Обновить список клиентов (применить поиск и фильтр)
function updateClientsList() {
    const clientsList = document.getElementById('clients-list');
    let filteredClients = clientStore.getAllClients();

    // Применить поиск
    if (currentSearch.trim()) {
        filteredClients = clientStore.searchClients(currentSearch);
    }

    // Применить фильтр
    if (currentFilter === 'active') {
        filteredClients = filteredClients.filter(client => Number(client.trainingsLeft) > 3);
    } else if (currentFilter === 'ending') {
        filteredClients = filteredClients.filter(client =>
            Number(client.trainingsLeft) >= 1 && Number(client.trainingsLeft) <= 3
        );
    }

    // Отрендерить карточки
    clientsList.innerHTML = '';
    if (filteredClients.length === 0) {
        clientsList.innerHTML = `
            <div class="empty-state empty-state--inline">
                <p class="empty-state__text">Клиенты не найдены</p>
            </div>
        `;
    } else {
        filteredClients.forEach(client => {
            const cardHtml = clientCard.createClientCard(client);
            clientsList.innerHTML += cardHtml;
        });
    }
}

// Обработчик поиска
function handleSearch(e) {
    currentSearch = e.target.value;
    updateClientsList();
}

// Обработчик изменения фильтра
function handleFilterChange(e, filterButtons) {
    const filterValue = e.target.getAttribute('data-filter');
    
    // Обновить активный класс кнопки
    filterButtons.forEach(btn => {
        btn.classList.remove('button--filter--active');
        if (btn.getAttribute('data-filter') === filterValue) {
            btn.classList.add('button--filter--active');
        }
    });

    // Обновить текущий фильтр и переотрисовать список
    currentFilter = filterValue;
    updateClientsList();
}

// Обработчик кнопок действий в карточках
function handleClientCardActions(e) {
    const action = e.target.getAttribute('data-action');
    const clientId = parseInt(e.target.getAttribute('data-client-id'));

    if (!action) {
        const card = e.target.closest('[data-client-id]');

        if (card) {
            window.location.hash = `#client-${card.dataset.clientId}`;
        }

        return;
    }

    if (action === 'edit-client') {
        const event = new CustomEvent('open-modal', { 
            detail: { type: 'edit-client', clientId } 
        });
        document.dispatchEvent(event);
    } else if (action === 'delete-client') {
        if (confirm('Удалить этого клиента?')) {
            try {
                clientStore.deleteClient(clientId);
                updateClientsList();
                const event = new CustomEvent('data-changed');
                document.dispatchEvent(event);
            } catch (error) {
                alert('Ошибка при удалении клиента: ' + error.message);
            }
        }
    }
}

// Обновить список (вызвать при изменении данных)
export function updateClients() {
    updateClientsList();
}
