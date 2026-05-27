import { crmApi } from '../api/index.js';
import { getStoredUser } from '../utils/auth.js';
import { showOnboarding } from '../utils/onboarding.js';
import { getFriendlyErrorMessage, setStatusMessage } from '../utils/messages.js';

let listenersAttached = false;
const ADMIN_EMAIL = 'mtnvch@mail.ru';
const FEEDBACK_STATUS_LABELS = {
    new: 'Новая',
    reviewed: 'На рассмотрении',
    resolved: 'Решена'
};

export async function renderSettings() {
    const root = document.getElementById('settings-root');

    if (!root) {
        return;
    }

    await crmApi.getSettings().catch(error => {
        console.warn('getSettings failed:', error);
    });

    const currentUser = getStoredUser();
    const isAdmin = isAdminUser(currentUser);
    let adminFeedback = [];
    let adminFeedbackError = '';

    if (isAdmin) {
        try {
            adminFeedback = await crmApi.getFeedback();
        } catch (error) {
            console.error('getFeedback failed:', error);
            adminFeedbackError = getFriendlyErrorMessage(error, 'Не удалось загрузить обратную связь пользователей.');
        }
    }

    root.innerHTML = `
        <section class="settings-section">
            <div class="settings-section__header">
                <div>
                    <h3 class="settings-section__title">Резервная копия</h3>
                    <p class="settings-section__description">
                        Сохраните данные Trainly в JSON-файл или восстановите их из ранее созданной копии.
                    </p>
                </div>
            </div>

            <div class="settings-backup">
                <article class="settings-backup__card">
                    <h4>Экспорт данных</h4>
                    <p>Скачайте резервную копию серверных данных текущего аккаунта: клиентов, расписания, программ, журнала, прогресса, настроек и уведомлений.</p>
                    <button class="button button--primary" type="button" data-backup-export>
                        Скачать резервную копию
                    </button>
                </article>

                <article class="settings-backup__card">
                    <h4>Импорт данных</h4>
                    <p>Импорт заменит текущие данные Trainly. Перед восстановлением лучше скачать свежую копию.</p>
                    <label class="button button--secondary settings-backup__import">
                        Импортировать копию
                        <input type="file" accept="application/json,.json" data-backup-import hidden>
                    </label>
                    <p class="settings-backup__warning">Импорт заменит серверные данные только текущего аккаунта Trainly.</p>
                </article>
            </div>

            <p class="settings-backup__status" data-backup-status></p>

            <article class="settings-backup__card">
                <h4>Обратная связь</h4>
                <p>Расскажите, что сломалось, что неудобно или какую идею стоит добавить в Trainly.</p>
                <form class="form" data-feedback-form>
                    <label class="form__group">
                        <span class="form__label">Тип обращения</span>
                        <select class="input-field" name="type">
                            <option value="bug">Баг</option>
                            <option value="inconvenience">Неудобство</option>
                            <option value="idea">Идея</option>
                            <option value="other">Другое</option>
                        </select>
                    </label>
                    <label class="form__group">
                        <span class="form__label">Сообщение</span>
                        <textarea class="input-field" name="message" rows="4" placeholder="Опишите, что произошло или чего не хватает..." required></textarea>
                    </label>
                    <button class="button button--primary" type="submit" data-feedback-submit>
                        Отправить
                    </button>
                    <p class="settings-backup__status" data-feedback-status aria-live="polite"></p>
                </form>
            </article>

            ${isAdmin ? renderAdminFeedbackBlock(adminFeedback, adminFeedbackError) : ''}

            <article class="settings-backup__card">
                <h4>Аккаунт</h4>
                <p>Выйдите из текущей сессии на этом устройстве. Данные аккаунта останутся на сервере и будут доступны после повторного входа.</p>
                <button class="button button--secondary" type="button" data-onboarding-open>
                    Показать onboarding снова
                </button>
                <button class="button button--secondary" type="button" data-auth-logout>
                    Выйти
                </button>
            </article>
        </section>
    `;

    attachSettingsEvents(root);
}

export function updateSettings() {
    const page = document.getElementById('settings-page');

    if (page?.classList.contains('page--active')) {
        renderSettings();
    }
}

function attachSettingsEvents(root) {
    if (listenersAttached) {
        return;
    }

    root.addEventListener('click', (event) => {
        const exportButton = event.target.closest('[data-backup-export]');

        if (exportButton) {
            crmApi.exportBackup()
                .then(() => showStatus('Данные экспортированы.', 'success'))
                .catch(error => {
                    console.error('exportBackup failed:', error);
                    showStatus(getFriendlyErrorMessage(error, 'Не удалось экспортировать данные.'), 'error');
                });
        }

        if (event.target.closest('[data-onboarding-open]')) {
            showOnboarding();
        }
    });

    root.addEventListener('submit', async (event) => {
        const form = event.target.closest('[data-feedback-form]');

        if (!form) {
            return;
        }

        event.preventDefault();

        if (form.dataset.submitting === 'true') {
            return;
        }

        const formData = new FormData(form);
        const message = String(formData.get('message') || '').trim();

        if (!message) {
            showFeedbackStatus(form, 'Напишите сообщение перед отправкой.', true);
            return;
        }

        setFeedbackSubmitting(form, true);
        showFeedbackStatus(form, '');

        try {
            await crmApi.createFeedback({
                type: formData.get('type') || 'other',
                message,
                page: window.location.hash || '#dashboard'
            });

            form.reset();
            showFeedbackStatus(form, 'Спасибо, обратная связь отправлена.');
        } catch (error) {
            console.error('createFeedback failed:', error);
            showFeedbackStatus(form, getFriendlyErrorMessage(error, 'Не удалось отправить обратную связь. Попробуйте позже.'), 'error');
        } finally {
            setFeedbackSubmitting(form, false);
        }
    });

    root.addEventListener('change', async (event) => {
        const statusSelect = event.target.closest('[data-feedback-status-select]');

        if (statusSelect) {
            const feedbackId = statusSelect.dataset.feedbackId;
            const card = statusSelect.closest('[data-admin-feedback-card]');
            const previousStatus = statusSelect.dataset.currentStatus || statusSelect.value;

            statusSelect.disabled = true;
            setAdminFeedbackStatus(card, '');

            try {
                const updatedFeedback = await crmApi.updateFeedbackStatus(feedbackId, statusSelect.value);
                statusSelect.dataset.currentStatus = updatedFeedback.status;
                setAdminFeedbackStatus(card, 'Статус обновлён.', 'success');
            } catch (error) {
                console.error('updateFeedbackStatus failed:', error);
                statusSelect.value = previousStatus;
                setAdminFeedbackStatus(card, getFriendlyErrorMessage(error, 'Не удалось обновить статус.'), 'error');
            } finally {
                statusSelect.disabled = false;
            }

            return;
        }

        const input = event.target.closest('[data-backup-import]');

        if (!input) {
            return;
        }

        const file = input.files?.[0];
        input.value = '';

        try {
            if (!file) {
                showStatus('Выберите JSON-файл резервной копии.', true);
                return;
            }

            if (!confirm('Импорт заменит текущие данные. Продолжить?')) {
                return;
            }

            await crmApi.importBackup(file);
            showStatus('Данные импортированы. Страница будет перезагружена.', 'success');
            setTimeout(() => window.location.reload(), 350);
        } catch (error) {
            console.error('importBackup failed:', error);
            showStatus(getFriendlyErrorMessage(error, 'Не удалось импортировать данные.'), 'error');
        }
    });

    listenersAttached = true;
}

function renderAdminFeedbackBlock(feedbackItems = [], errorMessage = '') {
    const content = errorMessage
        ? `<p class="settings-backup__status settings-backup__status--error">${escapeHtml(errorMessage)}</p>`
        : renderAdminFeedbackList(feedbackItems);

    return `
        <article class="settings-backup__card settings-feedback-admin">
            <h4>Обратная связь пользователей</h4>
            <p>Видно только владельцу продукта. Новые обращения отображаются сверху.</p>
            ${content}
        </article>
    `;
}

function renderAdminFeedbackList(feedbackItems = []) {
    if (!feedbackItems.length) {
        return '<p class="settings-feedback-admin__empty">Обратной связи пока нет.</p>';
    }

    return `
        <div class="settings-feedback-admin__list">
            ${feedbackItems.map(renderAdminFeedbackCard).join('')}
        </div>
    `;
}

function renderAdminFeedbackCard(item = {}) {
    const user = item.user || {};
    const status = normalizeFeedbackStatus(item.status);
    const userLabel = user.email || user.name || `user #${item.userId || ''}`.trim();
    const page = item.page || 'Страница не указана';

    return `
        <article class="settings-feedback-admin__item" data-admin-feedback-card>
            <div class="settings-feedback-admin__header">
                <span class="settings-feedback-admin__type">${escapeHtml(getFeedbackTypeLabel(item.type))}</span>
                <span class="settings-feedback-admin__date">${escapeHtml(formatDateTime(item.createdAt))}</span>
            </div>
            <p class="settings-feedback-admin__message">${escapeHtml(item.message || '')}</p>
            <div class="settings-feedback-admin__meta">
                <span>${escapeHtml(userLabel)}</span>
                <span>${escapeHtml(page)}</span>
            </div>
            <label class="form__group settings-feedback-admin__status">
                <span class="form__label">Статус</span>
                <select class="input-field" data-feedback-status-select data-feedback-id="${escapeHtml(item.id)}" data-current-status="${escapeHtml(status)}">
                    ${renderFeedbackStatusOptions(status)}
                </select>
            </label>
            <p class="settings-backup__status" data-admin-feedback-status aria-live="polite"></p>
        </article>
    `;
}

function renderFeedbackStatusOptions(selectedStatus) {
    return Object.entries(FEEDBACK_STATUS_LABELS)
        .map(([value, label]) => `
            <option value="${value}"${value === selectedStatus ? ' selected' : ''}>${label}</option>
        `)
        .join('');
}

function getFeedbackTypeLabel(type) {
    const labels = {
        bug: 'Баг',
        inconvenience: 'Неудобство',
        idea: 'Идея',
        other: 'Другое'
    };

    return labels[type] || 'Другое';
}

function normalizeFeedbackStatus(status) {
    return FEEDBACK_STATUS_LABELS[status] ? status : 'new';
}

function setAdminFeedbackStatus(card, message, type = 'success') {
    const status = card?.querySelector('[data-admin-feedback-status]');

    if (!status) {
        return;
    }

    setStatusMessage(status, message, normalizeStatusType(type), 'settings-backup__status');
}

function showStatus(message, type = 'success') {
    const status = document.querySelector('[data-backup-status]');

    if (!status) {
        return;
    }

    setStatusMessage(status, message, normalizeStatusType(type), 'settings-backup__status');
}

function showFeedbackStatus(form, message, type = 'success') {
    const status = form.querySelector('[data-feedback-status]');

    if (!status) {
        return;
    }

    setStatusMessage(status, message, normalizeStatusType(type), 'settings-backup__status');
}

function setFeedbackSubmitting(form, isSubmitting) {
    const submitButton = form.querySelector('[data-feedback-submit]');
    form.dataset.submitting = String(isSubmitting);

    if (submitButton) {
        submitButton.disabled = isSubmitting;
        submitButton.textContent = isSubmitting ? 'Отправляем...' : 'Отправить';
    }
}

function isAdminUser(user) {
    return String(user?.email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

function formatDateTime(value) {
    if (!value) {
        return 'Дата не указана';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Дата не указана';
    }

    return new Intl.DateTimeFormat('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

function normalizeStatusType(type) {
    if (typeof type === 'boolean') {
        return type ? 'error' : 'success';
    }

    return type;
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
