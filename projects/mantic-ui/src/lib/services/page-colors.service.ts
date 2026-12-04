import { DestroyRef, DOCUMENT, inject, Service, signal } from '@angular/core';

/**
 * Tells code that reads colors in script when they may have changed. CSS follows a theme by itself, a color read with
 * `getComputedStyle` is a snapshot. The page's colors change when a theme switches dark mode or sets a token on `<html>`
 * (`color-scheme`, a class or an inline custom property, as `m-mantic-theme` and runtime theming do), and when the
 * operating system switches dark mode (a theme in `auto` follows it through `light-dark()`).
 * Changes further down the page (e.g. `color-scheme` on a single element) are not seen.
 */
@Service()
export class PageColorsService {
    private readonly versionSignal = signal(0);
    /** Changes whenever the page's colors may have changed: read it in an effect to run that effect again then */
    public readonly version = this.versionSignal.asReadonly();

    public constructor() {
        const document = inject(DOCUMENT);
        const window = document.defaultView;
        // Nothing changes without a browser (server rendering)
        if (!window) {
            return;
        }
        const refresh = (): void => this.versionSignal.update(version => version + 1);
        const observer = new window.MutationObserver(refresh);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
        const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
        darkMode.addEventListener('change', refresh);
        inject(DestroyRef).onDestroy(() => {
            observer.disconnect();
            darkMode.removeEventListener('change', refresh);
        });
    }
}
