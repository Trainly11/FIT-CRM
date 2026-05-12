/**
 * mockData.js
 * ================================
 * Тестовые данные для инициализации приложения при первом запуске.
 * Содержит примеры клиентов и тренировок.
 */

export const mockClients = [
    {
        id: 1,
        name: 'Иван Петров',
        goal: 'weight loss',
        phone: '+7 900 111-22-33',
        notes: 'Любит короткие интенсивные тренировки, цель — стабильное снижение веса.',
        subscriptionEnd: '2026-06-15',
        trainingsTotal: 12,
        trainingsLeft: 8,
        trainingProgram: [
            {
                id: 1001,
                name: 'День A',
                exercises: [
                    {
                        id: 10001,
                        name: 'Жим ногами',
                        sets: 4,
                        notes: 'Контролировать колени'
                    },
                    {
                        id: 10002,
                        name: 'Тяга верхнего блока',
                        sets: 3,
                        notes: ''
                    }
                ]
            }
        ],
        workoutLog: [
            {
                id: 2001,
                date: new Date().toISOString().split('T')[0],
                dayId: 1001,
                dayName: 'День A',
                exercises: [
                    {
                        programExerciseId: 10001,
                        name: 'Жим ногами',
                        actualSets: '4',
                        actualWeight: '80',
                        actualReps: '12, 12, 10, 8',
                        comment: 'Последний подход тяжело'
                    },
                    {
                        programExerciseId: 10002,
                        name: 'Тяга верхнего блока',
                        actualSets: '3',
                        actualWeight: '45',
                        actualReps: '12, 12, 11',
                        comment: ''
                    }
                ],
                comment: 'Хорошая тренировка, темп держал уверенно.',
                createdAt: '2026-05-11T12:00:00Z'
            }
        ],
        createdAt: '2026-05-01T10:00:00Z'
    },
    {
        id: 2,
        name: 'Анна Смирнова',
        goal: 'muscle gain',
        phone: '+7 900 222-33-44',
        notes: 'Фокус на силовые тренировки и технику упражнений.',
        subscriptionEnd: '2026-06-01',
        trainingsTotal: 20,
        trainingsLeft: 3,
        trainingProgram: [],
        workoutLog: [],
        createdAt: '2026-04-15T14:30:00Z'
    },
    {
        id: 3,
        name: 'Дмитрий Волков',
        goal: 'general health',
        phone: '',
        notes: 'Тренировки без резких нагрузок, приоритет — самочувствие.',
        subscriptionEnd: '2026-07-30',
        trainingsTotal: 16,
        trainingsLeft: 12,
        trainingProgram: [],
        workoutLog: [],
        createdAt: '2026-05-05T09:15:00Z'
    },
    {
        id: 4,
        name: 'Елена Кузнецова',
        goal: 'weight loss',
        phone: '+7 900 444-55-66',
        notes: '',
        subscriptionEnd: '2026-05-25',
        trainingsTotal: 10,
        trainingsLeft: 2,
        trainingProgram: [],
        workoutLog: [],
        createdAt: '2026-04-20T11:45:00Z'
    }
];

export const mockTrainings = [
    {
        id: 101,
        clientId: 1,
        date: new Date().toISOString().split('T')[0],
        time: '18:00',
        type: 'cardio',
        completed: false,
        notes: '30 минут на беговой дорожке',
        createdAt: '2026-05-10T15:30:00Z'
    },
    {
        id: 102,
        clientId: 2,
        date: new Date().toISOString().split('T')[0],
        time: '19:00',
        type: 'strength',
        completed: false,
        notes: 'Акцент на верх тела',
        createdAt: '2026-05-10T16:00:00Z'
    },
    {
        id: 103,
        clientId: 3,
        date: new Date().toISOString().split('T')[0],
        time: '17:30',
        type: 'yoga',
        completed: false,
        notes: '',
        createdAt: '2026-05-10T14:45:00Z'
    },
    {
        id: 104,
        clientId: 4,
        date: new Date().toISOString().split('T')[0],
        time: '16:00',
        type: 'cardio',
        completed: false,
        notes: '20 минут на велотренажере',
        createdAt: '2026-05-10T13:20:00Z'
    }
];
