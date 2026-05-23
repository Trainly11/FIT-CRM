import { crmApi } from '../api/index.js';

let exerciseCache = null;
let exerciseCachePromise = null;

export function attachExerciseAutocomplete(root = document) {
    root.querySelectorAll('[data-exercise-autocomplete]').forEach(setupExerciseInput);
}

export function resetExerciseAutocompleteCache() {
    exerciseCache = null;
    exerciseCachePromise = null;
}

function setupExerciseInput(input) {
    if (input.dataset.exerciseAutocompleteReady === 'true') {
        return;
    }

    const field = input.closest('.form__group') || input.parentElement;
    const suggestions = document.createElement('div');

    input.dataset.exerciseAutocompleteReady = 'true';
    input.setAttribute('autocomplete', 'off');

    if (field) {
        field.classList.add('form__group--autocomplete');
        suggestions.className = 'exercise-autocomplete';
        suggestions.hidden = true;
        field.appendChild(suggestions);
    }

    input.addEventListener('input', () => updateSuggestions(input, suggestions));
    input.addEventListener('focus', () => updateSuggestions(input, suggestions));
    input.addEventListener('blur', () => hideSuggestions(suggestions));

    suggestions.addEventListener('pointerdown', event => {
        const option = event.target.closest('[data-exercise-suggestion]');

        if (!option) {
            return;
        }

        event.preventDefault();
        input.value = option.dataset.exerciseSuggestion || '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        hideSuggestions(suggestions);
    });
}

async function updateSuggestions(input, suggestions) {
    const query = String(input.value || '').trim().toLocaleLowerCase('ru-RU');

    if (!suggestions || query.length < 2) {
        hideSuggestions(suggestions);
        return;
    }

    const exercises = await loadExercises();
    const matches = exercises
        .filter(exercise => exercise.name.toLocaleLowerCase('ru-RU').includes(query))
        .slice(0, 8);

    if (document.activeElement !== input || matches.length === 0) {
        hideSuggestions(suggestions);
        return;
    }

    suggestions.innerHTML = matches.map(createSuggestionButton).join('');
    suggestions.hidden = false;
}

async function loadExercises() {
    if (exerciseCache) {
        return exerciseCache;
    }

    if (!exerciseCachePromise) {
        exerciseCachePromise = crmApi.getExercises()
            .then(exercises => {
                exerciseCache = Array.isArray(exercises) ? exercises : [];
                return exerciseCache;
            })
            .catch(error => {
                console.warn('getExercises for autocomplete failed:', error);
                exerciseCache = [];
                return exerciseCache;
            });
    }

    return exerciseCachePromise;
}

function hideSuggestions(suggestions) {
    if (!suggestions) {
        return;
    }

    suggestions.hidden = true;
    suggestions.innerHTML = '';
}

function createSuggestionButton(exercise) {
    const meta = [
        exercise.muscleGroup,
        exercise.category
    ].filter(Boolean).join(' • ');

    return `
        <button class="exercise-autocomplete__option" type="button" data-exercise-suggestion="${escapeAttribute(exercise.name)}">
            <span>${escapeHtml(exercise.name)}</span>
            ${meta ? `<small>${escapeHtml(meta)}</small>` : ''}
        </button>
    `;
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
