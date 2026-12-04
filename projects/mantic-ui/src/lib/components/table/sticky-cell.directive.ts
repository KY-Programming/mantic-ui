import { DestroyRef, Directive, inject } from '@angular/core';
import { TableComponent } from './table.component';

/**
 * Pins a cell of a scrollable m-table to the table's end edge while the rest of the row scrolls beneath it (e.g. the
 * cell of a row's "…" menu), and the header's last cell above it. Unlike `stickyLastColumn`, only the marked cells are
 * pinned: a row whose last cell belongs to another column (below a cell spanning several rows) keeps scrolling.
 * Does nothing in a table that does not scroll, or outside an m-table.
 * Usable as host directive: `hostDirectives: [StickyCellDirective]`.
 */
@Directive({
    selector: '[m-sticky-cell]',
    host: {
        class: 'm-sticky-cell'
    }
})
export class StickyCellDirective {
    public constructor() {
        const table = inject(TableComponent, { optional: true });
        if (table) {
            inject(DestroyRef).onDestroy(table.registerStickyCell());
        }
    }
}
