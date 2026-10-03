/**
 * design/preview-mock.js
 * ======================
 * Подменяет fetch моковыми ответами, чтобы приложение поднималось
 * без бэкенда и без логина. Только для дизайн-превью.
 */

const iso = (d) => d.toISOString().slice(0, 10);
const shift = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
};
const today = iso(new Date());

const CLIENTS = [
    { id: 1, name: 'Ирина Морозова',    goal: 'weight loss',    phone: '+7 900 111-22-33', packageTitle: 'Персональный · 12', totalSessions: 12, remainingSessions: 8,  packageStartDate: iso(shift(-30)), packageEndDate: iso(shift(24)),  packagePrice: 24000, notes: 'Бережём колени' },
    { id: 2, name: 'Пётр Соколов',      goal: 'general health', phone: '+7 900 222-33-44', packageTitle: 'Кардио · 10',       totalSessions: 10, remainingSessions: 2,  packageStartDate: iso(shift(-50)), packageEndDate: iso(shift(6)),   packagePrice: 18000, notes: '' },
    { id: 3, name: 'Анна Волкова',      goal: 'muscle gain',    phone: '+7 900 333-44-55', packageTitle: 'Персональный · 12', totalSessions: 12, remainingSessions: 11, packageStartDate: iso(shift(-7)),  packageEndDate: iso(shift(53)),  packagePrice: 24000, notes: '' },
    { id: 4, name: 'Дмитрий Кузнецов',  goal: 'muscle gain',    phone: '+7 900 444-55-66', packageTitle: 'Силовой · 8',       totalSessions: 8,  remainingSessions: 0,  packageStartDate: iso(shift(-70)), packageEndDate: iso(shift(-3)),  packagePrice: 16000, notes: 'Просил продлить' },
    { id: 5, name: 'Мария Лебедева',    goal: 'weight loss',    phone: '+7 900 555-66-77', packageTitle: 'Абонемент месяц',   totalSessions: 16, remainingSessions: 9,  packageStartDate: iso(shift(-14)), packageEndDate: iso(shift(16)),  packagePrice: 28000, notes: '' },
    { id: 6, name: 'Олег Никитин',      goal: 'general health', phone: '+7 900 666-77-88', packageTitle: 'Разовые',           totalSessions: 4,  remainingSessions: 1,  packageStartDate: iso(shift(-20)), packageEndDate: iso(shift(2)),   packagePrice: 8000,  notes: '' },
    { id: 7, name: 'Екатерина Панова',  goal: 'muscle gain',    phone: '+7 900 777-88-99', packageTitle: 'Персональный · 12', totalSessions: 12, remainingSessions: 5,  packageStartDate: iso(shift(-40)), packageEndDate: iso(shift(20)),  packagePrice: 24000, notes: '' },
    { id: 8, name: 'Сергей Гаврилов',   goal: 'weight loss',    phone: '+7 900 888-99-00', packageTitle: 'Кардио · 10',       totalSessions: 10, remainingSessions: 7,  packageStartDate: iso(shift(-12)), packageEndDate: iso(shift(30)),  packagePrice: 18000, notes: '' }
].map(c => ({
    ...c,
    subscriptionTitle: c.packageTitle,
    subscriptionEnd: c.packageEndDate,
    trainingsTotal: c.totalSessions,
    trainingsLeft: c.remainingSessions,
    packageType: 'sessions_period',
    packageNotes: '',
    archivedAt: null,
    createdAt: new Date(c.packageStartDate).toISOString()
}));

const WORKOUTS = [
    { id: 101, clientId: 1, clientName: 'Ирина Морозова',   trainingDayName: 'День A · Низ тела', date: today,        time: '09:00', status: 'completed' },
    { id: 102, clientId: 3, clientName: 'Анна Волкова',     trainingDayName: 'Растяжка',          date: today,        time: '12:30', status: 'scheduled' },
    { id: 103, clientId: 2, clientName: 'Пётр Соколов',     trainingDayName: 'Кардио',            date: today,        time: '15:30', status: 'scheduled' },
    { id: 104, clientId: 5, clientName: 'Мария Лебедева',   trainingDayName: 'День B · Верх',     date: today,        time: '18:00', status: 'scheduled' },
    { id: 105, clientId: 7, clientName: 'Екатерина Панова', trainingDayName: 'День A · Низ тела', date: iso(shift(1)), time: '10:00', status: 'scheduled' },
    { id: 106, clientId: 8, clientName: 'Сергей Гаврилов',  trainingDayName: 'Кардио',            date: iso(shift(1)), time: '13:00', status: 'scheduled' },
    { id: 107, clientId: 1, clientName: 'Ирина Морозова',   trainingDayName: 'День B · Верх',     date: iso(shift(2)), time: '09:00', status: 'scheduled' },
    { id: 108, clientId: 6, clientName: 'Олег Никитин',     trainingDayName: 'Общая',             date: iso(shift(3)), time: '11:00', status: 'scheduled' },
    { id: 109, clientId: 3, clientName: 'Анна Волкова',     trainingDayName: 'День A · Низ тела', date: iso(shift(4)), time: '17:00', status: 'scheduled' },
    { id: 110, clientId: 5, clientName: 'Мария Лебедева',   trainingDayName: 'Растяжка',          date: iso(shift(-1)), time: '19:00', status: 'completed' }
].map(w => ({ ...w, trainingDayId: null, notes: '', chargedSubscription: w.status === 'completed', completedAt: w.status === 'completed' ? new Date().toISOString() : null, createdAt: new Date().toISOString() }));

const EXERCISES = [
    { id: 1, name: 'Приседания со штангой', muscleGroup: 'Ноги',   equipment: 'Штанга',   isSystem: true },
    { id: 2, name: 'Жим ногами',            muscleGroup: 'Ноги',   equipment: 'Тренажёр', isSystem: true },
    { id: 3, name: 'Жим лёжа',              muscleGroup: 'Грудь',  equipment: 'Штанга',   isSystem: true },
    { id: 4, name: 'Тяга верхнего блока',   muscleGroup: 'Спина',  equipment: 'Тренажёр', isSystem: true },
    { id: 5, name: 'Румынская тяга',        muscleGroup: 'Ноги',   equipment: 'Штанга',   isSystem: true },
    { id: 6, name: 'Планка',                muscleGroup: 'Кор',    equipment: 'Без инвентаря', isSystem: true }
];

const PROGRAM_DAYS = [
    { id: 1001, name: 'День A · Низ тела', order: 1, exercises: [
        { id: 10001, name: 'Приседания со штангой', sets: 4, reps: '8-10', notes: 'Контролировать колени', order: 1 },
        { id: 10002, name: 'Румынская тяга',        sets: 3, reps: '10-12', notes: '', order: 2 },
        { id: 10003, name: 'Жим ногами',            sets: 3, reps: '12', notes: '', order: 3 }
    ]},
    { id: 1002, name: 'День B · Верх тела', order: 2, exercises: [
        { id: 10004, name: 'Жим лёжа',            sets: 4, reps: '8', notes: '', order: 1 },
        { id: 10005, name: 'Тяга верхнего блока', sets: 4, reps: '10', notes: '', order: 2 }
    ]}
];

const USER = { id: 1, email: 'trainer@trainly.app', name: 'Саша Корабельников', role: 'trainer', emailVerified: true };

const SETTINGS = {
    onboardingCompleted: true,
    reminderLeadMinutes: 60,
    remindersEnabled: true,
    theme: 'dark',
    workDayStart: '08:00',
    workDayEnd: '21:00',
    defaultSessionPrice: 2000
};

function respond(data, status = 200) {
    return {
        ok: status >= 200 && status < 300,
        status,
        headers: { get: () => 'application/json' },
        json: async () => (status === 204 ? null : { data })
    };
}

function route(pathname, method, body) {
    const p = pathname.replace(/\/+$/, '') || '/';

    if (p === '/auth/me' || p === '/auth/login' || p === '/auth/register') {
        return respond({ user: USER, token: 'preview-token' });
    }
    if (p === '/settings') return respond(SETTINGS);
    if (p === '/clients') {
        return method === 'POST'
            ? respond({ ...CLIENTS[0], ...body, id: Date.now() })
            : respond(CLIENTS);
    }
    if (p === '/scheduled-workouts') {
        return method === 'POST'
            ? respond({ ...WORKOUTS[0], ...body, id: Date.now() })
            : respond(WORKOUTS);
    }
    if (p === '/api/exercises') return respond(EXERCISES);
    if (p === '/api/program-templates') return respond([]);
    if (p === '/api/feedback') return respond([]);
    if (p === '/backup/export') return respond({ clients: CLIENTS, scheduledWorkouts: WORKOUTS });

    let m = p.match(/^\/clients\/(\d+)$/);
    if (m) return respond(CLIENTS.find(c => c.id === Number(m[1])) || CLIENTS[0]);

    m = p.match(/^\/clients\/(\d+)\/program$/);
    if (m) return respond(PROGRAM_DAYS);

    m = p.match(/^\/clients\/(\d+)\/workout-logs$/);
    if (m) return respond([]);

    m = p.match(/^\/clients\/(\d+)\/progress$/);
    if (m) return respond([
        { id: 1, clientId: Number(m[1]), date: iso(shift(-28)), weight: 74.5, chest: 96, waist: 82, hips: 100, notes: '' },
        { id: 2, clientId: Number(m[1]), date: iso(shift(-14)), weight: 73.1, chest: 95, waist: 80, hips: 99,  notes: '' },
        { id: 3, clientId: Number(m[1]), date: iso(shift(-1)),  weight: 71.8, chest: 95, waist: 78, hips: 98,  notes: 'Отличная динамика' }
    ]);

    m = p.match(/^\/scheduled-workouts\/(\d+)$/);
    if (m) {
        if (method === 'DELETE') return respond(null, 204);
        const found = WORKOUTS.find(w => w.id === Number(m[1])) || WORKOUTS[0];
        return respond(method === 'PATCH' ? { ...found, ...body } : found);
    }

    // всё остальное: пустой успешный ответ
    if (method === 'DELETE') return respond(null, 204);
    if (method === 'POST' || method === 'PATCH' || method === 'PUT') return respond({ id: Date.now(), ...(body || {}) });
    return respond([]);
}

export function installPreviewBackend() {
    localStorage.setItem('crm_auth_token', 'preview-token');
    localStorage.setItem('crm_current_user', JSON.stringify(USER));

    const realFetch = window.fetch.bind(window);

    window.fetch = async (input, init = {}) => {
        const url = typeof input === 'string' ? input : input.url;

        // сторонние запросы (шрифты и т.п.) пропускаем как есть
        if (!/onrender\.com|localhost:4000|crm_api_base_url/.test(url) && !url.startsWith('/')) {
            try { return await realFetch(input, init); } catch (e) { return respond([]); }
        }

        let pathname;
        try { pathname = new URL(url, location.href).pathname; }
        catch { pathname = url; }

        const method = (init.method || 'GET').toUpperCase();
        let body = null;
        try { body = init.body ? JSON.parse(init.body) : null; } catch { body = null; }

        await new Promise(r => setTimeout(r, 20));
        return route(pathname, method, body);
    };
}
