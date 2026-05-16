import * as authApi from '../api/authApi.js';

const TOKEN_KEY = 'crm_auth_token';
const USER_KEY = 'crm_current_user';

export async function register(email, password, name) {
    const result = await authApi.register(email, password, name);
    persistAuthResult(result);
    return result.user;
}

export async function login(email, password) {
    const result = await authApi.login(email, password);
    persistAuthResult(result);
    return result.user;
}

export function logout() {
    removeToken();
    localStorage.removeItem(USER_KEY);
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
    if (token) {
        localStorage.setItem(TOKEN_KEY, token);
    }
}

export function removeToken() {
    localStorage.removeItem(TOKEN_KEY);
}

export async function getCurrentUser() {
    const token = getToken();

    if (!token) {
        return null;
    }

    const result = await authApi.getCurrentUser(token);
    const user = result.user;
    setCurrentUser(user);
    return user;
}

export function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch (error) {
        localStorage.removeItem(USER_KEY);
        return null;
    }
}

function persistAuthResult(result) {
    setToken(result.token);
    setCurrentUser(result.user);
}

function setCurrentUser(user) {
    if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
}
