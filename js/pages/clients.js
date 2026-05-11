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
    const clientsList = document.getElementById('clients-list');
    const searchInput = document.getElementById('search-clients-input');
    const filterButtons = document.querySelectorAll('.button--filter');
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
        filteredClients = filteredClients.filter(client => {
            const today = new Date().toISOString().split('T')[0];
            return client.subscriptionEnd >= today;
        });
    } else if (currentFilter === 'ending') {
        const today = new Date();
        const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0];
        const todayStr = today.toISOString().split('T')[0];

        filteredClients = filteredClients.filter(client =>
            client.subscriptionEnd <= in7Days && client.subscriptionEnd >= todayStr
        );
    }

    // Отрендерить карточки
    clientsList.innerHTML = '';
    if (filteredClients.length === 0) {
        clientsList.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--color-text-secondary);">No clients found</div>';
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

    if (action === 'edit-client') {
        const event = new CustomEvent('open-modal', { 
            detail: { type: 'edit-client', clientId } 
        });
        document.dispatchEvent(event);
    } else if (action === 'delete-client') {
        if (confirm('Are you sure you want to delete this client?')) {
            try {
                clientStore.deleteClient(clientId);
                updateClientsList();
                const event = new CustomEvent('data-changed');
                document.dispatchEvent(event);
            } catch (error) {
                alert('Error deleting client: ' + error.message);
            }
        }
    }
}

// Обновить список (вызвать при изменении данных)
export function updateClients() {
    updateClientsList();
}
