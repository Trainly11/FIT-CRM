const STATUS_TYPES = ['success', 'error', 'info', 'loading'];

const TECHNICAL_ERROR_MAP = [
    {
        pattern: /failed to fetch|networkerror|network error|load failed|internet disconnected/i,
        message: 'Не удалось связаться с сервером. Проверьте интернет и попробуйте ещё раз.'
    },
    {
        pattern: /invalid credentials|invalid.*(email|password)|wrong password|incorrect password|user not found|unauthorized|401/i,
        message: 'Неверный email или пароль.'
    },
    {
        pattern: /exercise already exists|exercise.*duplicate|exercises.*duplicate/i,
        message: 'Такое упражнение уже есть.'
    },
    {
        pattern: /exercise name is required/i,
        message: 'Введите название упражнения.'
    },
    {
        pattern: /already.*(exists|registered)|email.*(exists|registered)/i,
        message: 'Этот email уже зарегистрирован.'
    },
    {
        pattern: /email.*(not verified|unverified)|verify.*email|email verification/i,
        message: 'Подтвердите email, чтобы войти.'
    },
    {
        pattern: /timeout|timed out/i,
        message: 'Сервер не ответил вовремя. Попробуйте ещё раз.'
    },
    {
        pattern: /api|backend|request failed|server error|internal server error|ошибка запроса к серверу/i,
        message: 'Не удалось выполнить запрос. Попробуйте позже.'
    }
];

export function getFriendlyErrorMessage(error, fallback = 'Не удалось выполнить действие. Попробуйте позже.') {
    const rawMessage = getRawErrorMessage(error);

    if (!rawMessage) {
        return fallback;
    }

    const mappedMessage = getMappedTechnicalMessage(rawMessage);
    if (mappedMessage) {
        return mappedMessage;
    }

    if (isHumanReadableRussian(rawMessage)) {
        return rawMessage;
    }

    return fallback;
}

export function setStatusMessage(element, message = '', type = 'info', classPrefix = 'status-message') {
    if (!element) {
        return;
    }

    element.textContent = message;
    element.classList.add(classPrefix);

    STATUS_TYPES.forEach(statusType => {
        element.classList.remove(`${classPrefix}--${statusType}`);
    });

    if (message) {
        element.classList.add(`${classPrefix}--${normalizeStatusType(type)}`);
    }
}

function getRawErrorMessage(error) {
    if (typeof error === 'string') {
        return error.trim();
    }

    return String(error?.message || '').trim();
}

function getMappedTechnicalMessage(message) {
    return TECHNICAL_ERROR_MAP.find(entry => entry.pattern.test(message))?.message || '';
}

function isHumanReadableRussian(message) {
    return /[А-Яа-яЁё]/.test(message);
}

function normalizeStatusType(type) {
    return STATUS_TYPES.includes(type) ? type : 'info';
}
