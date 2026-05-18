import { crmApi } from '../api/index.js';

let listenersAttached = false;

export async function renderSettings() {
    const root = document.getElementById('settings-root');

    if (!root) {
        return;
    }

    await crmApi.getSettings().catch(error => {
        console.warn('getSettings failed:', error);
    });

    root.innerHTML = `
        <section class="settings-section">
            <div class="settings-section__header">
                <div>
                    <h3 class="settings-section__title">Резервная копия</h3>
                    <p class="settings-section__description">
                        Сохраните данные CRM в JSON-файл или восстановите их из ранее созданной копии.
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
                    <p>Импорт заменит текущие данные CRM. Перед восстановлением лучше скачать свежую копию.</p>
                    <label class="button button--secondary settings-backup__import">
                        Импортировать копию
                        <input type="file" accept="application/json,.json" data-backup-import hidden>
                    </label>
                    <p class="settings-backup__warning">Импорт заменит серверные данные только текущего аккаунта FIT-CRM.</p>
                </article>
            </div>

            <p class="settings-backup__status" data-backup-status></p>

            <article class="settings-backup__card">
                <h4>Аккаунт</h4>
                <p>Выйдите из текущей сессии на этом устройстве. Данные аккаунта останутся на backend и будут доступны после повторного входа.</p>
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
                .then(() => showStatus('Резервная копия скачана.'))
                .catch(error => showStatus(error.message || 'Не удалось скачать резервную копию.', true));
        }
    });

    root.addEventListener('change', async (event) => {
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
            showStatus('Данные восстановлены. Страница будет перезагружена.');
            setTimeout(() => window.location.reload(), 350);
        } catch (error) {
            showStatus(error.message || 'Не удалось импортировать резервную копию.', true);
        }
    });

    listenersAttached = true;
}

function showStatus(message, isError = false) {
    const status = document.querySelector('[data-backup-status]');

    if (!status) {
        return;
    }

    status.textContent = message;
    status.classList.toggle('settings-backup__status--error', isError);
}
