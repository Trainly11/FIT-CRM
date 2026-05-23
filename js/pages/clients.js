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

import { crmApi } from '../api/index.js';
import * as clientCard from '../components/clientCard.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';

let currentFilter = 'all';
let currentClientStatus = 'active';
let currentSearch = '';
let isClientsPageInitialized = false;

document.addEventListener('crm-state-reset', () => {
    currentFilter = 'all';
    currentClientStatus = 'active';
    currentSearch = '';
    const searchInput = document.getElementById('search-clients-input');

    if (searchInput) {
        searchInput.value = '';
    }
});

// Отрендерить страницу Clients
export function renderClients() {
    const page = document.getElementById('clients-page');
    const clientsList = document.getElementById('clients-list');
    const searchInput = document.getElementById('search-clients-input');
    const filterButtons = page.querySelectorAll('[data-filter]');
    const statusButtons = page.querySelectorAll('[data-client-status]');
    const addClientBtn = document.getElementById('add-client-btn');

    // Отчистить список
    clientsList.innerHTML = '';
    syncClientStatusButtons(statusButtons);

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

    statusButtons.forEach(btn => {
        btn.addEventListener('click', (e) => handleClientStatusChange(e, statusButtons));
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
async function updateClientsList() {
    const clientsList = document.getElementById('clients-list');

    try {
        let filteredClients = await crmApi.getClients({ status: currentClientStatus });

        // Применить поиск
        if (currentSearch.trim()) {
            const search = currentSearch.trim().toLowerCase();
            filteredClients = filteredClients.filter(client =>
                String(client.name || '').toLowerCase().includes(search)
            );
        }

        // Применить фильтр
        if (currentFilter === 'active') {
            filteredClients = await filterClientsByStatus(filteredClients, 'active');
        } else if (currentFilter === 'ending') {
            filteredClients = await filterClientsByStatus(filteredClients, 'ending');
        } else if (currentFilter === 'expired') {
            filteredClients = await filterClientsByStatus(filteredClients, ['expired', 'no_sessions']);
        } else if (currentFilter === 'none') {
            filteredClients = await filterClientsByStatus(filteredClients, 'none');
        }

        // Отрендерить карточки
        clientsList.innerHTML = '';
        if (filteredClients.length === 0) {
            clientsList.innerHTML = `
                <div class="empty-state empty-state--inline">
                    <p class="empty-state__text">${currentClientStatus === 'archived' ? 'В архиве пока нет клиентов' : 'Клиенты не найдены'}</p>
                </div>
            `;
        } else {
            filteredClients.forEach(client => {
                const cardHtml = clientCard.createClientCard(client, { view: currentClientStatus });
                clientsList.innerHTML += cardHtml;
            });
        }
    } catch (error) {
        console.error('getClients failed:', error);
        clientsList.innerHTML = `
            <div class="empty-state empty-state--inline">
                <p class="empty-state__text">${escapeHtml(getFriendlyErrorMessage(error, 'Не удалось загрузить клиентов.'))}</p>
            </div>
        `;
    }
}

// Обработчик поиска
async function filterClientsByStatus(clients, status) {
    const targetStatuses = Array.isArray(status) ? status : [status];
    const entries = await Promise.all(clients.map(async client => ({
        client,
        status: (await crmApi.getClientSubscriptionStatus(client)).status
    })));

    return entries
        .filter(entry => targetStatuses.includes(entry.status))
        .map(entry => entry.client);
}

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

function handleClientStatusChange(e, statusButtons) {
    const nextStatus = e.target.getAttribute('data-client-status') === 'archived' ? 'archived' : 'active';

    currentClientStatus = nextStatus;
    syncClientStatusButtons(statusButtons);
    updateClientsList();
}

function syncClientStatusButtons(statusButtons) {
    statusButtons.forEach(btn => {
        btn.classList.toggle('button--filter--active', btn.getAttribute('data-client-status') === currentClientStatus);
    });
}

// Обработчик кнопок действий в карточках
async function handleClientCardActions(e) {
    const actionButton = e.target.closest('[data-action]');
    const action = actionButton?.getAttribute('data-action');
    const clientId = parseInt(actionButton?.getAttribute('data-client-id') || '', 10);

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
    } else if (action === 'archive-client') {
        if (confirm('Отправить клиента в архив? Данные клиента сохранятся.')) {
            try {
                await crmApi.archiveClient(clientId);
                await updateClientsList();
                alert('Клиент отправлен в архив.');
                const event = new CustomEvent('data-changed');
                document.dispatchEvent(event);
            } catch (error) {
                console.error('archiveClient failed:', error);
                alert(getFriendlyErrorMessage(error, 'Не удалось отправить клиента в архив.'));
            }
        }
    } else if (action === 'unarchive-client') {
        try {
            await crmApi.unarchiveClient(clientId);
            await updateClientsList();
            alert('Клиент возвращён из архива.');
            const event = new CustomEvent('data-changed');
            document.dispatchEvent(event);
        } catch (error) {
            console.error('unarchiveClient failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось вернуть клиента из архива.'));
        }
    } else if (action === 'delete-client') {
        if (confirm('Удаление безвозвратно удалит клиента и связанные данные. Продолжить?')) {
            try {
                await crmApi.deleteClient(clientId);
                await updateClientsList();
                const event = new CustomEvent('data-changed');
                document.dispatchEvent(event);
            } catch (error) {
                console.error('deleteClient failed:', error);
                alert(getFriendlyErrorMessage(error, 'Не удалось удалить клиента.'));
            }
        }
    }
}

// Обновить список (вызвать при изменении данных)
export function updateClients() {
    return updateClientsList();
}

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(value).replace(/[&<>"']/g, m => map[m]);
}
