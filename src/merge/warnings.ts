import WARNING_STYLES from './warnings.inject.css';

/**
 * Shows warnings on top of the merged request. The box is placed outside `<body>`, because
 * the exports treat everything in the body as part of the request.
 */
export function showWarnings(warnings: readonly string[]): void {
    if (warnings.length === 0) return;

    const style = document.createElement('style');
    style.textContent = WARNING_STYLES;

    const box = document.createElement('div');
    box.className = 'four-restaurant-warnings';
    for (const warning of warnings) {
        const line = document.createElement('div');
        line.textContent = warning;
        box.append(line);
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Aizvērt';
    button.addEventListener('click', () => {
        box.remove();
        style.remove();
    });
    box.append(button);

    document.head.append(style);
    document.documentElement.append(box);
}
