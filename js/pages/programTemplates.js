import { crmApi } from '../api/index.js';
import { createEmptyState as createRichEmptyState } from '../components/emptyState.js';
import { attachExerciseAutocomplete } from '../utils/exerciseAutocomplete.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';
import { createIcon } from '../utils/uiIcons.js';

let templates = [];
let formState = null;
let pageInitialized = false;
let statusMessage = '';
let statusType = 'info';

export async function renderProgramTemplates() {
    const page = document.getElementById('program-templates-page');
    const root = document.getElementById('program-templates-root');

    if (!page || !root) {
        return;
    }

    if (!pageInitialized) {
        root.addEventListener('click', handleTemplatesClick);
        root.addEventListener('submit', handleTemplatesSubmit);
        pageInitialized = true;
    }

    root.innerHTML = createLoadingState();

    try {
        templates = await crmApi.getProgramTemplates();
        renderTemplatesRoot(root);
    } catch (error) {
        console.error('getProgramTemplates failed:', error);
        root.innerHTML = createErrorState(getFriendlyErrorMessage(error, 'Не удалось загрузить шаблоны программ.'));
    }
}

async function handleTemplatesClick(event) {
    const action = event.target.closest('[data-template-action]');

    if (!action) {
        return;
    }

    const root = document.getElementById('program-templates-root');
    const actionName = action.dataset.templateAction;
    const templateId = Number(action.dataset.templateId);
    const dayIndex = Number(action.dataset.dayIndex);
    const exerciseIndex = Number(action.dataset.exerciseIndex);

    if (actionName === 'create') {
        formState = createEmptyTemplateState();
        setStatus('', 'info');
        renderTemplatesRoot(root);
        return;
    }

    if (actionName === 'cancel') {
        formState = null;
        setStatus('', 'info');
        renderTemplatesRoot(root);
        return;
    }

    if (actionName === 'edit') {
        try {
            formState = toTemplateFormState(await crmApi.getProgramTemplate(templateId));
            setStatus('', 'info');
            renderTemplatesRoot(root);
        } catch (error) {
            console.error('getProgramTemplate failed:', error);
            setStatus(getFriendlyErrorMessage(error, 'Не удалось открыть шаблон.'), 'error');
            renderTemplatesRoot(root);
        }
        return;
    }

    if (actionName === 'delete') {
        if (!confirm('Удалить шаблон программы?')) {
            return;
        }

        try {
            await crmApi.deleteProgramTemplate(templateId);
            templates = templates.filter(template => Number(template.id) !== templateId);
            setStatus('Шаблон удалён.', 'success');
            renderTemplatesRoot(root);
        } catch (error) {
            console.error('deleteProgramTemplate failed:', error);
            setStatus(getFriendlyErrorMessage(error, 'Не удалось удалить шаблон.'), 'error');
            renderTemplatesRoot(root);
        }
        return;
    }

    if (!formState) {
        return;
    }

    formState = readTemplateFormState(root);

    if (actionName === 'add-day') {
        formState.days.push(createEmptyDay(formState.days.length));
        renderTemplatesRoot(root);
        return;
    }

    if (actionName === 'delete-day') {
        formState.days = formState.days.filter((_, index) => index !== dayIndex);
        renderTemplatesRoot(root);
        return;
    }

    if (actionName === 'add-exercise') {
        formState.days[dayIndex]?.exercises.push(createEmptyExercise(formState.days[dayIndex].exercises.length));
        renderTemplatesRoot(root);
        return;
    }

    if (actionName === 'delete-exercise') {
        const day = formState.days[dayIndex];
        if (day) {
            day.exercises = day.exercises.filter((_, index) => index !== exerciseIndex);
            renderTemplatesRoot(root);
        }
    }
}

async function handleTemplatesSubmit(event) {
    const form = event.target.closest('[data-template-form]');

    if (!form) {
        return;
    }

    event.preventDefault();

    const root = document.getElementById('program-templates-root');
    formState = readTemplateFormState(root);

    if (!formState.title.trim()) {
        setStatus('Введите название шаблона.', 'error');
        renderTemplatesRoot(root);
        return;
    }

    if (formState.days.length === 0) {
        setStatus('Добавьте хотя бы один тренировочный день.', 'error');
        renderTemplatesRoot(root);
        return;
    }

    try {
        const saved = formState.id
            ? await crmApi.updateProgramTemplate(formState.id, formState)
            : await crmApi.createProgramTemplate(formState);
        const existingIndex = templates.findIndex(template => Number(template.id) === Number(saved.id));

        if (existingIndex >= 0) {
            templates[existingIndex] = saved;
        } else {
            templates = [saved, ...templates];
        }

        formState = null;
        setStatus(existingIndex >= 0 ? 'Шаблон обновлён.' : 'Шаблон создан.', 'success');
        renderTemplatesRoot(root);
    } catch (error) {
        console.error('saveProgramTemplate failed:', error);
        setStatus(getFriendlyErrorMessage(error, 'Не удалось сохранить шаблон.'), 'error');
        renderTemplatesRoot(root);
    }
}

function renderTemplatesRoot(root) {
    root.innerHTML = `
        <div class="program-templates">
            <div class="program-templates__toolbar">
                <div>
                    <p class="program-templates__eyebrow">Быстрое заполнение программ</p>
                    <h3 class="program-templates__title">Готовые шаблоны</h3>
                </div>
                <button class="button button--primary" type="button" data-template-action="create">
                    ${createIcon('plus')}<span>Создать шаблон</span>
                </button>
            </div>
            ${statusMessage ? `<p class="program-templates__status program-templates__status--${statusType}">${escapeHtml(statusMessage)}</p>` : ''}
            ${formState ? createTemplateForm(formState) : ''}
            ${templates.length === 0 ? createTemplatesEmptyState() : createTemplatesList(templates)}
        </div>
    `;
    attachExerciseAutocomplete(root);
}

function createTemplatesList(items) {
    return `
        <div class="program-template-list">
            ${items.map(createTemplateCard).join('')}
        </div>
    `;
}

function createTemplateCard(template) {
    return `
        <article class="program-template-card">
            <div class="program-template-card__body">
                <h4>${escapeHtml(template.title)}</h4>
                ${template.category ? `<p>${escapeHtml(template.category)}</p>` : ''}
                <span>${template.dayCount} ${getPlural(template.dayCount, 'день', 'дня', 'дней')} · ${template.exerciseCount} ${getPlural(template.exerciseCount, 'упражнение', 'упражнения', 'упражнений')}</span>
            </div>
            <div class="program-template-card__actions">
                <button class="button button--secondary button--sm" type="button" data-template-action="edit" data-template-id="${template.id}">
                    ${createIcon('edit')}<span>Редактировать</span>
                </button>
                <button class="button button--text button--sm program-action--danger" type="button" data-template-action="delete" data-template-id="${template.id}">
                    ${createIcon('trash')}<span>Удалить</span>
                </button>
            </div>
        </article>
    `;
}

function createTemplateForm(state) {
    return `
        <form class="program-template-form" data-template-form>
            <header class="program-template-form__header">
                <div>
                    <h3>${state.id ? 'Редактировать шаблон' : 'Новый шаблон'}</h3>
                    <p>Шаблон копируется клиенту как независимая программа.</p>
                </div>
                <button class="button button--text button--sm" type="button" data-template-action="cancel">
                    Закрыть
                </button>
            </header>
            <div class="program-form__grid program-template-form__meta">
                <label class="form__group">
                    <span class="form__label">Название</span>
                    <input class="input-field" name="title" type="text" value="${escapeAttribute(state.title)}" maxlength="120" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Категория / цель</span>
                    <input class="input-field" name="category" type="text" value="${escapeAttribute(state.category)}" maxlength="120" placeholder="Например, ягодицы / 2 дня">
                </label>
            </div>
            <label class="form__group">
                <span class="form__label">Заметки к шаблону</span>
                <textarea class="input-field" name="notes" maxlength="500">${escapeHtml(state.notes)}</textarea>
            </label>
            <div class="program-template-days">
                ${state.days.length === 0 ? createTemplateDaysEmptyState() : state.days.map(createTemplateDayForm).join('')}
            </div>
            <div class="program-form__actions">
                <button class="button button--secondary" type="button" data-template-action="add-day">
                    ${createIcon('plus')}<span>Добавить день</span>
                </button>
                <button class="button button--primary" type="submit">
                    ${state.id ? 'Сохранить шаблон' : 'Создать шаблон'}
                </button>
            </div>
        </form>
    `;
}

function createTemplateDayForm(day, dayIndex) {
    return `
        <section class="program-day program-template-day" data-template-day-index="${dayIndex}">
            <header class="program-template-day__header">
                <div class="program-template-day__heading">
                    <span class="program-template-day__badge">${createIcon('day')}<span>День ${dayIndex + 1}</span></span>
                    <strong>${escapeHtml(day.title || `День ${dayIndex + 1}`)}</strong>
                </div>
                <button class="button button--text button--sm program-action--danger program-template-day__delete" type="button" data-template-action="delete-day" data-day-index="${dayIndex}">
                    ${createIcon('trash')}<span>Удалить день</span>
                </button>
            </header>
            <div class="program-template-day__title-fields">
                <label class="form__group">
                    <span class="form__label">Название дня</span>
                    <input class="input-field" name="day-title-${dayIndex}" type="text" value="${escapeAttribute(day.title)}" maxlength="100">
                </label>
                <label class="form__group">
                    <span class="form__label">Заметки дня</span>
                    <input class="input-field" name="day-notes-${dayIndex}" type="text" value="${escapeAttribute(day.notes)}" maxlength="300">
                </label>
            </div>
            <div class="program-template-day__tools">
                <button class="button button--secondary button--sm" type="button" data-template-action="add-exercise" data-day-index="${dayIndex}">
                    ${createIcon('plus')}<span>Упражнение</span>
                </button>
            </div>
            <div class="program-template-exercises">
                ${day.exercises.length === 0 ? createTemplateExercisesEmptyState(dayIndex) : day.exercises.map((exercise, exerciseIndex) => createTemplateExerciseForm(exercise, dayIndex, exerciseIndex)).join('')}
            </div>
        </section>
    `;
}

function createTemplateExerciseForm(exercise, dayIndex, exerciseIndex) {
    const prefix = `exercise-${dayIndex}-${exerciseIndex}`;

    return `
        <article class="program-exercise program-template-exercise" data-template-exercise-index="${exerciseIndex}">
            <header class="program-template-exercise__header">
                <span class="program-template-exercise__badge">${exerciseIndex + 1}</span>
                <div>
                    <strong>${escapeHtml(exercise.name || 'Новое упражнение')}</strong>
                    <span>Упражнение дня</span>
                </div>
            </header>
            <div class="program-form__grid program-template-exercise__grid">
                <label class="form__group">
                    <span class="form__label">Упражнение</span>
                    <input class="input-field" name="${prefix}-name" type="text" value="${escapeAttribute(exercise.name)}" data-exercise-autocomplete required>
                </label>
                <label class="form__group">
                    <span class="form__label">Подходы</span>
                    <input class="input-field" name="${prefix}-sets" type="number" min="0" step="1" value="${escapeAttribute(exercise.sets)}">
                </label>
                <label class="form__group">
                    <span class="form__label">Повторы</span>
                    <input class="input-field" name="${prefix}-reps" type="text" value="${escapeAttribute(exercise.reps)}">
                </label>
                <label class="form__group">
                    <span class="form__label">Вес</span>
                    <input class="input-field" name="${prefix}-weight" type="text" value="${escapeAttribute(exercise.weight)}">
                </label>
                <label class="form__group">
                    <span class="form__label">Отдых</span>
                    <input class="input-field" name="${prefix}-rest" type="text" value="${escapeAttribute(exercise.rest)}">
                </label>
            </div>
            <label class="form__group">
                <span class="form__label">Заметки</span>
                <textarea class="input-field" name="${prefix}-notes" maxlength="400">${escapeHtml(exercise.notes)}</textarea>
            </label>
            <div class="program-template-exercise__actions">
                <button class="button button--text button--sm program-action--danger" type="button" data-template-action="delete-exercise" data-day-index="${dayIndex}" data-exercise-index="${exerciseIndex}">
                    ${createIcon('trash')}<span>Удалить упражнение</span>
                </button>
            </div>
        </article>
    `;
}

function readTemplateFormState(root) {
    const form = root.querySelector('[data-template-form]');
    const formData = form ? new FormData(form) : new FormData();
    const current = formState || createEmptyTemplateState();

    return {
        id: current.id || null,
        title: String(formData.get('title') || '').trim(),
        category: String(formData.get('category') || '').trim(),
        notes: String(formData.get('notes') || '').trim(),
        days: current.days.map((day, dayIndex) => ({
            title: String(formData.get(`day-title-${dayIndex}`) || '').trim() || `День ${dayIndex + 1}`,
            notes: String(formData.get(`day-notes-${dayIndex}`) || '').trim(),
            order: dayIndex,
            exercises: day.exercises.map((exercise, exerciseIndex) => {
                const prefix = `exercise-${dayIndex}-${exerciseIndex}`;
                return {
                    name: String(formData.get(`${prefix}-name`) || '').trim(),
                    sets: Number(formData.get(`${prefix}-sets`)) || 0,
                    reps: String(formData.get(`${prefix}-reps`) || '').trim(),
                    weight: String(formData.get(`${prefix}-weight`) || '').trim(),
                    rest: String(formData.get(`${prefix}-rest`) || '').trim(),
                    notes: String(formData.get(`${prefix}-notes`) || '').trim(),
                    order: exerciseIndex
                };
            }).filter(exercise => exercise.name)
        }))
    };
}

function createEmptyTemplateState() {
    return {
        id: null,
        title: '',
        category: '',
        notes: '',
        days: [createEmptyDay(0)]
    };
}

function createEmptyDay(index) {
    return {
        title: `День ${index + 1}`,
        notes: '',
        order: index,
        exercises: [createEmptyExercise(0)]
    };
}

function createEmptyExercise(index) {
    return {
        name: '',
        sets: '',
        reps: '',
        weight: '',
        rest: '',
        notes: '',
        order: index
    };
}

function toTemplateFormState(template) {
    return {
        id: template.id,
        title: template.title,
        category: template.category,
        notes: template.notes,
        days: template.days.length > 0
            ? template.days.map((day, dayIndex) => ({
                title: day.title || `День ${dayIndex + 1}`,
                notes: day.notes || '',
                order: dayIndex,
                exercises: day.exercises.length > 0
                    ? day.exercises.map((exercise, exerciseIndex) => ({
                        ...exercise,
                        order: exerciseIndex
                    }))
                    : [createEmptyExercise(0)]
            }))
            : [createEmptyDay(0)]
    };
}

function createLoadingState() {
    return `
        <div class="empty-state empty-state--inline">
            <p class="empty-state__text">Загружаем шаблоны...</p>
        </div>
    `;
}

function createErrorState(message) {
    return `
        <div class="empty-state empty-state--inline">
            <p class="empty-state__text">${escapeHtml(message)}</p>
        </div>
    `;
}

function createTemplatesEmptyState() {
    return createRichEmptyState({
        title: 'Шаблонов пока нет',
        description: 'Создайте готовую программу, чтобы потом быстро вставлять её клиентам.',
        icon: 'templates',
        primary: {
            label: 'Создать шаблон',
            attrs: 'data-template-action="create"'
        }
    });
}

function createTemplateDaysEmptyState() {
    return createRichEmptyState({
        title: 'В шаблоне пока нет дней',
        description: 'Добавьте тренировочный день и упражнения.',
        icon: 'day',
        primary: {
            label: 'Добавить день',
            attrs: 'data-template-action="add-day"'
        },
        className: 'empty-state--compact'
    });
}

function createTemplateExercisesEmptyState(dayIndex) {
    return createRichEmptyState({
        title: 'В этом дне пока нет упражнений',
        description: 'Добавьте упражнения или используйте подсказки из справочника.',
        icon: 'plus',
        primary: {
            label: 'Добавить упражнение',
            attrs: `data-template-action="add-exercise" data-day-index="${dayIndex}"`
        },
        className: 'empty-state--compact'
    });
}

function setStatus(message, type = 'info') {
    statusMessage = message;
    statusType = type;
}

function getPlural(count, one, few, many) {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return one;
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return few;
    }

    return many;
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
