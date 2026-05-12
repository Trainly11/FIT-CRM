/**
 * utils/workoutLog.js
 * ================================
 * Helpers for workout log view-models and future progress analytics.
 */

export function getPreviousExerciseResult(workoutLog = [], exercise, excludeEntryId = null, options = {}) {
    if (!Array.isArray(workoutLog) || !exercise) {
        return null;
    }

    const { dayId = null } = options;
    const results = [...workoutLog]
        .filter(entry => Number(entry.id) !== Number(excludeEntryId))
        .flatMap(entry => (Array.isArray(entry.exercises) ? entry.exercises : []).map(result => ({
            ...result,
            entryDayId: entry.dayId,
            entryDate: entry.date,
            entryCreatedAt: entry.createdAt
        })));
    const exerciseId = Number(exercise.id ?? exercise.programExerciseId);
    const hasExerciseId = Number.isFinite(exerciseId) && exerciseId > 0;

    if (hasExerciseId) {
        const idMatches = results.filter(result => Number(result.programExerciseId) === exerciseId);
        const sameDayIdMatches = filterByDay(idMatches, dayId);

        if (idMatches.length > 0) {
            return sortResults(sameDayIdMatches.length > 0 ? sameDayIdMatches : idMatches)[0] || null;
        }
    }

    const legacyNameMatches = results.filter(result =>
        !Number(result.programExerciseId)
        && normalizeName(result.name) === normalizeName(exercise.name)
    );
    const sameDayLegacyMatches = filterByDay(legacyNameMatches, dayId);

    return sortResults(sameDayLegacyMatches.length > 0 ? sameDayLegacyMatches : legacyNameMatches)[0] || null;
}

export function getPreviousWorkoutForDay(workoutLog = [], dayId, excludeEntryId = null) {
    if (!Array.isArray(workoutLog) || !dayId) {
        return null;
    }

    return [...workoutLog]
        .filter(entry => Number(entry.id) !== Number(excludeEntryId))
        .filter(entry => Number(entry.dayId) === Number(dayId))
        .sort((first, second) => getEntryTime(second) - getEntryTime(first))[0] || null;
}

export function getExerciseProgressComparison(currentResult, previousResult) {
    if (!currentResult || !previousResult) {
        return null;
    }

    const weightDelta = parseFirstNumber(currentResult.actualWeight) - parseFirstNumber(previousResult.actualWeight);
    const repsDelta = sumNumbers(currentResult.actualReps) - sumNumbers(previousResult.actualReps);
    const changes = [];

    if (Number.isFinite(weightDelta) && weightDelta > 0) {
        changes.push(`+${formatNumber(weightDelta)} кг к прошлому разу`);
    }

    if (Number.isFinite(repsDelta) && repsDelta > 0) {
        changes.push(`+${formatNumber(repsDelta)} повт.`);
    }

    if (changes.length > 0) {
        return changes.join(' · ');
    }

    const hasComparableWeight = Number.isFinite(parseFirstNumber(currentResult.actualWeight))
        && Number.isFinite(parseFirstNumber(previousResult.actualWeight));
    const hasComparableReps = Number.isFinite(sumNumbers(currentResult.actualReps))
        && Number.isFinite(sumNumbers(previousResult.actualReps));

    return hasComparableWeight || hasComparableReps ? 'Без изменений' : null;
}

function filterByDay(results, dayId) {
    if (!dayId) {
        return [];
    }

    return results.filter(result => Number(result.entryDayId) === Number(dayId));
}

function sortResults(results) {
    return [...results].sort((first, second) => getResultTime(second) - getResultTime(first));
}

function getResultTime(result) {
    const rawDate = result.entryDate || result.entryCreatedAt;
    const time = rawDate ? new Date(rawDate).getTime() : 0;
    return Number.isFinite(time) ? time : 0;
}

function getEntryTime(entry) {
    const rawDate = entry.date || entry.createdAt;
    const time = rawDate ? new Date(rawDate).getTime() : 0;
    return Number.isFinite(time) ? time : 0;
}

function parseFirstNumber(value) {
    const match = String(value || '').replace(',', '.').match(/-?\d+(\.\d+)?/);
    return match ? Number(match[0]) : Number.NaN;
}

function sumNumbers(value) {
    const matches = String(value || '').replace(/,/g, ' ').match(/-?\d+(\.\d+)?/g);

    if (!matches) {
        return Number.NaN;
    }

    return matches.reduce((sum, item) => sum + Number(item), 0);
}

function formatNumber(value) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}

function normalizeName(name) {
    return String(name || '').trim().toLowerCase();
}
