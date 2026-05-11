/**
 * pages/trainings.js
 * ================================
 * Логика страницы Trainings (расписание тренировок).
 * Отвечает за отрисовку списка тренировок на сегодня и управление ими.
 * 
 * Экспортируемые функции:
 * - renderTrainings()
 * - updateTrainingsList()
 */

import * as trainingStore from '../storage/trainingStore.js';
import * as clientStore from '../storage/clientStore.js';
import * as trainingRow from '../components/trainingRow.js';

let isTrainingsPageInitialized = false;

// Отрендерить страницу Trainings
export function renderTrainings() {
    const trainingsList = document.getElementById('trainings-list');
    const addTrainingBtn = document.getElementById('add-training-btn');

    // Отчистить список
    trainingsList.innerHTML = '';

    // Загрузить тренировки
    updateTrainingsList();

    if (isTrainingsPageInitialized) {
        return;
    }

    // Привязать обработчики событий
    addTrainingBtn.addEventListener('click', () => {
        const event = new CustomEvent('open-modal', { detail: { type: 'add-training' } });
        document.dispatchEvent(event);
    });

    // Делегирование событий для кнопок в тренировках
    trainingsList.addEventListener('click', handleTrainingRowActions);
    isTrainingsPageInitialized = true;
}

// Обновить список тренировок
function updateTrainingsList() {
    const trainingsList = document.getElementById('trainings-list');
    const trainings = trainingStore.getTrainingsForToday();
    const allClients = clientStore.getAllClients();

    // Создать map для быстрого поиска имён клиентов
    const clientsMap = {};
    allClients.forEach(client => {
        clientsMap[client.id] = client.name;
    });

    // Отчистить и отрендерить
    trainingsList.innerHTML = '';
    
    if (trainings.length === 0) {
        trainingsList.innerHTML = `
            <div class="empty-state empty-state--inline">
                <p class="empty-state__text">Сегодня тренировок нет</p>
            </div>
        `;
    } else {
        trainings.forEach(training => {
            const clientName = clientsMap[training.clientId] || 'Неизвестный клиент';
            const rowHtml = trainingRow.createTrainingRow(training, clientName);
            trainingsList.innerHTML += rowHtml;
        });
    }
}

// Обработчик кнопок действий в строках тренировок
function handleTrainingRowActions(e) {
    const action = e.target.getAttribute('data-action');
    const trainingId = parseInt(e.target.getAttribute('data-training-id'));

    try {
        if (action === 'complete-training') {
            trainingStore.markTrainingAsCompleted(trainingId);
            updateTrainingsList();
            const event = new CustomEvent('data-changed');
            document.dispatchEvent(event);
        } else if (action === 'uncomplete-training') {
            trainingStore.markTrainingAsIncomplete(trainingId);
            updateTrainingsList();
            const event = new CustomEvent('data-changed');
            document.dispatchEvent(event);
        } else if (action === 'delete-training') {
            if (confirm('Удалить эту тренировку?')) {
                trainingStore.deleteTraining(trainingId);
                updateTrainingsList();
                const event = new CustomEvent('data-changed');
                document.dispatchEvent(event);
            }
        }
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
}

// Обновить список тренировок (вызвать при изменении данных)
export function updateTrainings() {
    updateTrainingsList();
}
