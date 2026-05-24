/**
 * Small inline SVG icons for local UI polish.
 * Keeps the project dependency-free and lets icons inherit text color.
 */

const ICONS = {
    target: `
        <circle cx="12" cy="12" r="8"></circle>
        <circle cx="12" cy="12" r="4"></circle>
        <path d="M12 8v4l3 2"></path>
    `,
    package: `
        <path d="M21 8.5 12 3 3 8.5l9 5.5 9-5.5Z"></path>
        <path d="M3 8.5V16l9 5 9-5V8.5"></path>
        <path d="M12 14v7"></path>
    `,
    calendar: `
        <rect x="4" y="5" width="16" height="15" rx="2"></rect>
        <path d="M8 3v4"></path>
        <path d="M16 3v4"></path>
        <path d="M4 10h16"></path>
    `,
    edit: `
        <path d="M12 20h9"></path>
        <path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z"></path>
    `,
    archive: `
        <path d="M4 7h16"></path>
        <path d="M6 7v12h12V7"></path>
        <path d="M8 4h8l2 3H6l2-3Z"></path>
        <path d="M10 12h4"></path>
    `,
    trash: `
        <path d="M4 7h16"></path>
        <path d="M10 11v6"></path>
        <path d="M14 11v6"></path>
        <path d="M6 7l1 14h10l1-14"></path>
        <path d="M9 7V4h6v3"></path>
    `,
    plus: `
        <path d="M12 5v14"></path>
        <path d="M5 12h14"></path>
    `,
    exercise: `
        <path d="M6 12h12"></path>
        <path d="M4 9v6"></path>
        <path d="M20 9v6"></path>
        <path d="M8 8v8"></path>
        <path d="M16 8v8"></path>
    `,
    day: `
        <path d="M5 4h14v16H5z"></path>
        <path d="M8 8h8"></path>
        <path d="M8 12h8"></path>
        <path d="M8 16h5"></path>
    `
};

export function createIcon(name, className = 'ui-icon') {
    const paths = ICONS[name];

    if (!paths) {
        return '';
    }

    return `
        <svg class="${className}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">
            ${paths}
        </svg>
    `;
}
