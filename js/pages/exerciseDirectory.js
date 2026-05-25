import { crmApi } from '../api/index.js';
import { createEmptyState as createRichEmptyState } from '../components/emptyState.js';
import { getFriendlyErrorMessage, setStatusMessage } from '../utils/messages.js';
import { resetExerciseAutocompleteCache } from '../utils/exerciseAutocomplete.js';

const MUSCLE_GROUPS = [
    'Ягодицы',
    'Квадрицепс',
    'Бицепс бедра',
    'Спина',
    'Грудь',
    'Плечи',
    'Бицепс',
    'Трицепс',
    'Пресс',
    'Икры',
    'Всё тело',
    'Кардио',
    'Мобилити',
    'Растяжка'
];

const CATEGORIES = [
    'Силовое',
    'Кардио',
    'Растяжка',
    'Мобилити',
    'Функциональное',
    'Разминка'
];

const EQUIPMENT_OPTIONS = [
    'Без оборудования',
    'Гантели',
    'Штанга',
    'Тренажёр',
    'Блок',
    'Резинка',
    'Гиря',
    'TRX/петли',
    'Скамья',
    'Босу',
    'Мяч'
];

const DIFFICULTIES = ['Новичок', 'Средний', 'Продвинутый'];
const EXERCISE_PAGE_SIZE = 12;

let listenersAttached = false;
let search = '';
let muscleGroup = '';
let category = '';
let requestId = 0;
let visibleExerciseCount = EXERCISE_PAGE_SIZE;

export function renderExerciseDirectory() {
    const root = document.getElementById('exercise-directory-root');

    if (!root) {
        return;
    }

    if (!root.dataset.initialized) {
        root.innerHTML = createDirectoryShell();
        root.dataset.initialized = 'true';
    }

    attachExerciseDirectoryEvents(root);
    updateExerciseList(root);
}

function attachExerciseDirectoryEvents(root) {
    if (listenersAttached) {
        return;
    }

    root.addEventListener('input', event => {
        const searchInput = event.target.closest('[data-exercise-search]');

        if (!searchInput) {
            return;
        }

        search = searchInput.value;
        visibleExerciseCount = EXERCISE_PAGE_SIZE;
        updateExerciseList(root);
    });

    root.addEventListener('change', event => {
        const muscleSelect = event.target.closest('[data-exercise-muscle-filter]');
        const categorySelect = event.target.closest('[data-exercise-category-filter]');

        if (muscleSelect) {
            muscleGroup = muscleSelect.value;
            visibleExerciseCount = EXERCISE_PAGE_SIZE;
            updateExerciseList(root);
            return;
        }

        if (categorySelect) {
            category = categorySelect.value;
            visibleExerciseCount = EXERCISE_PAGE_SIZE;
            updateExerciseList(root);
        }
    });

    root.addEventListener('click', event => {
        if (event.target.closest('[data-exercise-form-toggle]')) {
            const form = root.querySelector('[data-exercise-form]');
            form.hidden = !form.hidden;
            return;
        }

        if (event.target.closest('[data-exercise-clear-filters]')) {
            search = '';
            muscleGroup = '';
            category = '';
            root.querySelector('[data-exercise-search]').value = '';
            root.querySelector('[data-exercise-muscle-filter]').value = '';
            root.querySelector('[data-exercise-category-filter]').value = '';
            visibleExerciseCount = EXERCISE_PAGE_SIZE;
            updateExerciseList(root);
            return;
        }

        if (event.target.closest('[data-exercise-show-more]')) {
            visibleExerciseCount += EXERCISE_PAGE_SIZE;
            updateExerciseList(root, { keepStatus: true });
        }
    });

    root.addEventListener('submit', async event => {
        const form = event.target.closest('[data-exercise-form]');

        if (!form) {
            return;
        }

        event.preventDefault();

        if (form.dataset.submitting === 'true') {
            return;
        }

        const formData = new FormData(form);
        const name = String(formData.get('name') || '').trim();

        if (!name) {
            showStatus(root, 'Введите название упражнения.', 'error');
            return;
        }

        setFormSubmitting(form, true);
        showStatus(root, 'Сохраняем упражнение...', 'loading');

        try {
            await crmApi.createExercise({
                name,
                muscleGroup: formData.get('muscleGroup'),
                category: formData.get('category'),
                equipment: formData.get('equipment'),
                difficulty: formData.get('difficulty')
            });

            form.reset();
            form.hidden = true;
            resetExerciseAutocompleteCache();
            showStatus(root, 'Упражнение добавлено.', 'success');
            updateExerciseList(root, { keepStatus: true });
        } catch (error) {
            console.error('createExercise failed:', error);
            showStatus(root, getFriendlyErrorMessage(error, 'Не удалось добавить упражнение.'), 'error');
        } finally {
            setFormSubmitting(form, false);
        }
    });

    listenersAttached = true;
}

async function updateExerciseList(root, options = {}) {
    const list = root.querySelector('[data-exercise-list]');
    const currentRequestId = ++requestId;

    if (!list) {
        return;
    }

    if (!options.keepStatus) {
        showStatus(root, 'Загружаем упражнения...', 'loading');
    }

    try {
        const exercises = await crmApi.getExercises({
            search,
            muscleGroup,
            category
        });

        if (currentRequestId !== requestId) {
            return;
        }

        list.innerHTML = exercises.length
            ? createExerciseList(exercises)
            : createExerciseEmptyState();

        if (!options.keepStatus) {
            showStatus(root, '', 'info');
        }
    } catch (error) {
        console.error('getExercises failed:', error);
        list.innerHTML = createLoadErrorState();
        showStatus(root, getFriendlyErrorMessage(error, 'Не удалось загрузить упражнения.'), 'error');
    }
}

function createExerciseList(exercises) {
    const visibleExercises = exercises.slice(0, visibleExerciseCount);
    const hasMore = exercises.length > visibleExerciseCount;

    return `
        <div class="exercise-directory__result-meta">
            Показано ${visibleExercises.length} из ${exercises.length}
        </div>
        ${visibleExercises.map(createExerciseCard).join('')}
        ${hasMore ? `
            <button class="button button--secondary exercise-directory__show-more" type="button" data-exercise-show-more>
                Показать ещё
            </button>
        ` : ''}
    `;
}

function createDirectoryShell() {
    return `
        <section class="exercise-directory" aria-label="Справочник упражнений">
            <div class="exercise-directory__header">
                <div>
                    <h3 class="exercise-directory__title">Справочник упражнений</h3>
                    <p class="exercise-directory__subtitle">Базовые упражнения и ваши личные варианты для программ клиентов.</p>
                </div>
                <button class="button button--secondary button--sm" type="button" data-exercise-form-toggle>
                    Добавить упражнение
                </button>
            </div>

            <div class="exercise-directory__filters">
                <input class="input-field" type="search" placeholder="Поиск упражнения" data-exercise-search>
                <select class="input-field" data-exercise-muscle-filter>
                    <option value="">Все группы мышц</option>
                    ${createOptions(MUSCLE_GROUPS)}
                </select>
                <select class="input-field" data-exercise-category-filter>
                    <option value="">Все типы</option>
                    ${createOptions(CATEGORIES)}
                </select>
                <button class="button button--text button--sm" type="button" data-exercise-clear-filters>
                    Сбросить
                </button>
            </div>

            <form class="exercise-directory__form" data-exercise-form hidden>
                <div class="exercise-directory__form-grid">
                    <label class="form__group">
                        <span class="form__label">Название</span>
                        <input class="input-field" name="name" type="text" maxlength="120" required>
                    </label>
                    <label class="form__group">
                        <span class="form__label">Мышечная группа</span>
                        <select class="input-field" name="muscleGroup">
                            <option value="">Не указана</option>
                            ${createOptions(MUSCLE_GROUPS)}
                        </select>
                    </label>
                    <label class="form__group">
                        <span class="form__label">Тип</span>
                        <select class="input-field" name="category">
                            <option value="">Не указан</option>
                            ${createOptions(CATEGORIES)}
                        </select>
                    </label>
                    <label class="form__group">
                        <span class="form__label">Оборудование</span>
                        <select class="input-field" name="equipment">
                            <option value="">Не указано</option>
                            ${createOptions(EQUIPMENT_OPTIONS)}
                        </select>
                    </label>
                    <label class="form__group">
                        <span class="form__label">Сложность</span>
                        <select class="input-field" name="difficulty">
                            <option value="">Не указана</option>
                            ${createOptions(DIFFICULTIES)}
                        </select>
                    </label>
                </div>
                <div class="exercise-directory__actions">
                    <button class="button button--primary" type="submit">Сохранить упражнение</button>
                </div>
            </form>

            <p class="exercise-directory__status" data-exercise-status aria-live="polite"></p>
            <div class="exercise-directory__list" data-exercise-list></div>
        </section>
    `;
}

function createExerciseCard(exercise) {
    const meta = [
        exercise.muscleGroup,
        exercise.category,
        exercise.equipment,
        exercise.difficulty
    ].filter(Boolean);

    return `
        <article class="exercise-card">
            <div>
                <h4 class="exercise-card__title">${escapeHtml(exercise.name)}</h4>
                <p class="exercise-card__meta">${escapeHtml(meta.join(' • ') || 'Без деталей')}</p>
            </div>
            <span class="exercise-card__badge ${exercise.isSystem ? 'exercise-card__badge--system' : 'exercise-card__badge--custom'}">
                ${exercise.isSystem ? 'Базовое' : 'Моё'}
            </span>
        </article>
    `;
}

function createExerciseEmptyState() {
    return createRichEmptyState({
        title: 'Упражнение не найдено',
        description: 'Проверьте название или добавьте своё упражнение.',
        marker: '⌕',
        primary: {
            label: 'Добавить упражнение',
            attrs: 'data-exercise-form-toggle'
        }
    });
}

function createLoadErrorState() {
    return createRichEmptyState({
        title: 'Не удалось загрузить упражнения',
        description: 'Попробуйте обновить страницу или повторить позже.',
        marker: '!'
    });
}

function createOptions(values) {
    return values
        .map(value => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`)
        .join('');
}

function showStatus(root, message, type = 'info') {
    setStatusMessage(root.querySelector('[data-exercise-status]'), message, type, 'exercise-directory__status');
}

function setFormSubmitting(form, isSubmitting) {
    form.dataset.submitting = String(isSubmitting);
    form.querySelectorAll('button, input, select').forEach(element => {
        element.disabled = isSubmitting;
    });
}

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(value || '').replace(/[&<>"']/g, char => map[char]);
}

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#096;');
}
