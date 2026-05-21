const DEFAULT_API_BASE_URL = 'https://fit-crm.onrender.com';

export async function register(email, password, name) {
    return request('/auth/register', {
        method: 'POST',
        body: { email, password, name }
    });
}

export async function login(email, password) {
    return request('/auth/login', {
        method: 'POST',
        body: { email, password }
    });
}

export async function getCurrentUser(token) {
    return request('/auth/me', {
        method: 'GET',
        token
    });
}

export async function verifyEmail(token) {
    return request('/api/auth/verify-email', {
        method: 'POST',
        body: { token }
    });
}

export async function resendVerification(email) {
    return request('/api/auth/resend-verification', {
        method: 'POST',
        body: { email }
    });
}

async function request(path, options = {}) {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
        method: options.method || 'GET',
        headers: createHeaders(options),
        body: options.body ? JSON.stringify(options.body) : undefined
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message = payload.error?.message || 'Ошибка запроса к серверу';
        throw new Error(message);
    }

    return payload.data;
}

function createHeaders(options) {
    const headers = {
        'Content-Type': 'application/json'
    };

    if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
    }

    return headers;
}

function getApiBaseUrl() {
    const configuredUrl = localStorage.getItem('crm_api_base_url')
        || DEFAULT_API_BASE_URL;

    return String(configuredUrl).replace(/\/+$/, '');
}
