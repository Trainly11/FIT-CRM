/**
 * Local Lucide-style SVG icons.
 * All icons use currentColor and stay dependency-free.
 */

const ICONS = {
    home: `
        <path d="m3 11 9-8 9 8"></path>
        <path d="M5 10v10h14V10"></path>
        <path d="M9 20v-6h6v6"></path>
    `,
    dashboard: `
        <rect x="3" y="3" width="7" height="7" rx="1"></rect>
        <rect x="14" y="3" width="7" height="7" rx="1"></rect>
        <rect x="14" y="14" width="7" height="7" rx="1"></rect>
        <rect x="3" y="14" width="7" height="7" rx="1"></rect>
    `,
    clients: `
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
    `,
    users: `
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
    `,
    calendar: `
        <path d="M8 2v4"></path>
        <path d="M16 2v4"></path>
        <rect x="3" y="4" width="18" height="18" rx="2"></rect>
        <path d="M3 10h18"></path>
    `,
    packages: `
        <path d="m21 8-9-5-9 5 9 5 9-5Z"></path>
        <path d="M3 8v8l9 5 9-5V8"></path>
        <path d="M12 13v8"></path>
    `,
    package: `
        <path d="m21 8-9-5-9 5 9 5 9-5Z"></path>
        <path d="M3 8v8l9 5 9-5V8"></path>
        <path d="M12 13v8"></path>
    `,
    more: `
        <circle cx="5" cy="12" r="1"></circle>
        <circle cx="12" cy="12" r="1"></circle>
        <circle cx="19" cy="12" r="1"></circle>
    `,
    settings: `
        <path d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Z"></path>
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.04.04a2 2 0 1 1-2.83 2.83l-.04-.04A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21a2 2 0 1 1-4 0v-.06a1.7 1.7 0 0 0-.4-1.1 1.7 1.7 0 0 0-1-.6 1.7 1.7 0 0 0-1.88.34l-.04.04a2 2 0 1 1-2.83-2.83l.04-.04A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3a2 2 0 1 1 0-4h.06a1.7 1.7 0 0 0 1.1-.4 1.7 1.7 0 0 0 .6-1 1.7 1.7 0 0 0-.34-1.88l-.04-.04a2 2 0 1 1 2.83-2.83l.04.04A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3a2 2 0 1 1 4 0v.06a1.7 1.7 0 0 0 .4 1.1 1.7 1.7 0 0 0 1 .6 1.7 1.7 0 0 0 1.88-.34l.04-.04a2 2 0 1 1 2.83 2.83l-.04.04A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 .6 1 1.7 1.7 0 0 0 1.1.4H21a2 2 0 1 1 0 4h-.06a1.7 1.7 0 0 0-1.1.4 1.7 1.7 0 0 0-.6 1Z"></path>
    `,
    notifications: `
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"></path>
        <path d="M10 21a2 2 0 0 0 4 0"></path>
    `,
    bell: `
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"></path>
        <path d="M10 21a2 2 0 0 0 4 0"></path>
    `,
    workouts: `
        <path d="M6 12h12"></path>
        <path d="M4 9v6"></path>
        <path d="M20 9v6"></path>
        <path d="M8 8v8"></path>
        <path d="M16 8v8"></path>
    `,
    exercise: `
        <path d="M6 12h12"></path>
        <path d="M4 9v6"></path>
        <path d="M20 9v6"></path>
        <path d="M8 8v8"></path>
        <path d="M16 8v8"></path>
    `,
    exerciseDirectory: `
        <path d="M8 6h13"></path>
        <path d="M8 12h13"></path>
        <path d="M8 18h13"></path>
        <path d="M3 6h.01"></path>
        <path d="M3 12h.01"></path>
        <path d="M3 18h.01"></path>
    `,
    templates: `
        <rect x="8" y="2" width="8" height="4" rx="1"></rect>
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
        <path d="M8 11h8"></path>
        <path d="M8 16h6"></path>
    `,
    feedback: `
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z"></path>
    `,
    backup: `
        <path d="M12 3v12"></path>
        <path d="m7 10 5 5 5-5"></path>
        <path d="M5 21h14"></path>
    `,
    download: `
        <path d="M12 3v12"></path>
        <path d="m7 10 5 5 5-5"></path>
        <path d="M5 21h14"></path>
    `,
    upload: `
        <path d="M12 21V9"></path>
        <path d="m7 14 5-5 5 5"></path>
        <path d="M5 3h14"></path>
    `,
    progress: `
        <path d="M3 3v18h18"></path>
        <path d="m19 9-5 5-4-4-4 4"></path>
    `,
    chart: `
        <path d="M3 3v18h18"></path>
        <path d="m19 9-5 5-4-4-4 4"></path>
    `,
    payments: `
        <rect x="2" y="5" width="20" height="14" rx="2"></rect>
        <path d="M2 10h20"></path>
        <path d="M7 15h3"></path>
    `,
    edit: `
        <path d="M12 20h9"></path>
        <path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z"></path>
    `,
    trash: `
        <path d="M3 6h18"></path>
        <path d="M8 6V4h8v2"></path>
        <path d="m19 6-1 14H6L5 6"></path>
        <path d="M10 11v6"></path>
        <path d="M14 11v6"></path>
    `,
    delete: `
        <path d="M3 6h18"></path>
        <path d="M8 6V4h8v2"></path>
        <path d="m19 6-1 14H6L5 6"></path>
        <path d="M10 11v6"></path>
        <path d="M14 11v6"></path>
    `,
    archive: `
        <rect x="3" y="4" width="18" height="4" rx="1"></rect>
        <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"></path>
        <path d="M10 12h4"></path>
    `,
    plus: `
        <path d="M12 5v14"></path>
        <path d="M5 12h14"></path>
    `,
    back: `
        <path d="M19 12H5"></path>
        <path d="m12 19-7-7 7-7"></path>
    `,
    search: `
        <circle cx="11" cy="11" r="8"></circle>
        <path d="m21 21-4.35-4.35"></path>
    `,
    filter: `
        <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3Z"></path>
    `,
    check: `
        <path d="m20 6-11 11-5-5"></path>
    `,
    success: `
        <path d="m20 6-11 11-5-5"></path>
    `,
    warning: `
        <path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
        <path d="M12 9v4"></path>
        <path d="M12 17h.01"></path>
    `,
    target: `
        <circle cx="12" cy="12" r="8"></circle>
        <circle cx="12" cy="12" r="4"></circle>
        <path d="M12 8v4l3 2"></path>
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
        <svg class="${className}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
            ${paths}
        </svg>
    `;
}

export function replaceIconPlaceholders(root = document) {
    root.querySelectorAll('[data-ui-icon]').forEach(element => {
        const iconName = element.dataset.uiIcon;
        const className = element.dataset.uiIconClass || 'ui-icon';
        element.innerHTML = createIcon(iconName, className);
    });
}
