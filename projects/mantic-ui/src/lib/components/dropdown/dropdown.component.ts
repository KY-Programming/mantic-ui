import { Component, computed, contentChildren, effect, ElementRef, inject, input, model, NgZone, OnInit, output, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { fromEvent, timer } from 'rxjs';
import { filter, takeUntil } from 'rxjs';
import { InvertibleComponent } from '../../base/invertible.component';
import { AttachedDirective } from '../../directives/attached.directive';
import { toBoolean, toBooleanWithUndefined } from '../../helpers/to-boolean';
import { inheritableBooleanModel } from '../../helpers/transformable-model';
import { BooleanLike } from '../../models/boolean-like';
import { DropdownItemComponent } from '../dropdown-item/dropdown-item.component';
import { IconComponent } from '../icon/icon.component';
import { IconSize } from '../icon/models/icon-size';
import { IconType } from '../icon/models/icon-type';
import { readonlyDefaults } from '../input/readonly-defaults';
import { DropDownSelectionService } from './dropdown-selection.service';
import { DropdownValue } from './dropdown-value';

@Component({
    selector: 'm-dropdown',
    templateUrl: './dropdown.component.html',
    styleUrls: ['./dropdown.component.scss'],
    imports: [FormsModule, IconComponent, DropdownItemComponent],
    providers: [...InvertibleComponent.providers, DropDownSelectionService],
    hostDirectives: [AttachedDirective.default],
    host: {
        '[class.multiple]': 'multiple()',
        '[attr.tabindex]': 'tabIndex()',
        '[class.search]': 'searchClass()',
        '[class.active]': 'isActive()',
        '[class.readonly]': 'readonly()',
        '[class.readonly-lock]': 'showReadonlyLock()',
        '[class.upward]': 'isUpwardClass()',
        '(focusin)': 'focus()',
        '(focusout)': 'blur()',
        '(click)': 'toggle()',
        '(keydown)': 'onKeyDown($event)'
    }
})
export class DropdownComponent<T = unknown> extends InvertibleComponent implements OnInit {
    public static readonly defaults = {
        dropdownIcon: signal<IconType>('dropdown'),
        dropdownIconSize: signal<IconSize>(undefined),
        deleteIcon: signal<IconType>('delete'),
        deleteIconSize: signal<IconSize>(undefined),
        inverted: signal(false)
    };
    private static readonly upwardThreshold = 120;
    private static readonly viewportMargin = 8;
    private readonly dropDownSelectionService = inject(DropDownSelectionService);
    private readonly zone = inject(NgZone);
    protected readonly defaults = DropdownComponent.defaults;
    protected readonly textElement = viewChild<ElementRef<HTMLDivElement>>('htmlElement');
    protected readonly menuElement = viewChild<ElementRef<HTMLDivElement>>('menuElement');
    protected readonly inputElement = viewChild<ElementRef<HTMLInputElement>>('inputElement');
    private readonly contentItems = contentChildren(DropdownItemComponent);
    private readonly viewItems = viewChildren(DropdownItemComponent);
    protected readonly itemComponents = computed(() => [...this.contentItems(), ...this.viewItems()]);
    public readonly multiple = input<boolean, BooleanLike>(false, { transform: toBoolean });
    public readonly search = input<boolean, BooleanLike>(false, { transform: toBoolean });
    public readonly placeholder = input<string>();
    public readonly fluid = input<boolean, BooleanLike>(false, { transform: toBoolean });
    public readonly animationDuration = input(200);
    public readonly filter = model<string>();
    public readonly name = model<string>();
    public readonly filterValue = input(true);
    public readonly filterText = input(true);
    public readonly icon = input<IconType>();
    public readonly iconSize = input<IconSize>();
    public readonly dropdownIcon = input<IconType>();
    public readonly dropdownIconSize = input<IconSize>();
    public readonly deleteIcon = input<IconType>();
    public readonly deleteIconSize = input<IconSize>();
    public readonly filterType = input<'startsWith' | 'contains'>('startsWith');
    public readonly selectFirst = input<boolean, BooleanLike>(false, { transform: toBoolean });
    public readonly allowFreeText = input<boolean, BooleanLike>(false, { transform: toBoolean });
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly valueInput = input<T | undefined>(undefined, { alias: 'value' });
    private readonly valueState = signal<T | undefined>(undefined);
    public readonly value = this.valueState.asReadonly();
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly itemsInput = input<DropdownValue<T>[] | null | undefined>(undefined, { alias: 'items' });
    private readonly itemsState = signal<DropdownValue<T>[] | undefined>(undefined);
    public readonly items = this.itemsState.asReadonly();
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly disabledInput = input<boolean, BooleanLike>(false, { alias: 'disabled', transform: toBoolean });
    public readonly disabledChange = output<boolean>();
    public readonly disabled = inheritableBooleanModel(this.disabledInput, this.disabledChange);
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly readonlyInput = input<boolean, BooleanLike>(false, { alias: 'readonly', transform: toBoolean });
    public readonly readonlyChange = output<boolean>();
    public readonly readonly = inheritableBooleanModel(this.readonlyInput, this.readonlyChange);
    public readonly readonlyIcon = input<IconType>();
    public readonly readonlyText = input<string>();
    public readonly hideReadonlyIcon = input<boolean | undefined, BooleanLike>(undefined, { transform: toBooleanWithUndefined });
    protected readonly showReadonlyLock = computed(() => this.readonly() && !(this.hideReadonlyIcon() ?? readonlyDefaults.isIconHidden()));
    protected readonly currentReadonlyIcon = computed(() => this.readonlyIcon() ?? readonlyDefaults.icon());
    protected readonly currentReadonlyText = computed(() => this.readonlyText() ?? readonlyDefaults.text());
    /** The styles only stop the mouse: everything that changes the value or opens the menu checks this as well */
    private readonly isLocked = computed(() => this.disabled() || this.readonly());
    // A readonly dropdown stays reachable with the keyboard, as a readonly input does; a disabled one does not
    public readonly tabIndex = computed(() => this.search() || this.disabled() ? undefined : 0);
    public readonly searchClass = computed(() => this.search() || this.allowFreeText());
    public readonly isActive = signal(false);
    public readonly isDefault = signal(true);
    public readonly isMenuVisible = signal(false);
    public readonly isHidden = signal(false);
    public readonly isSlidingIn = signal(false);
    public readonly isSlidingOut = signal(false);
    public readonly isFiltered = signal(false);
    public readonly isLoading = signal(false);
    public readonly selectedIndex = signal<number | undefined>(undefined);
    public readonly selectedItem = signal<DropdownValue<T> | undefined>(undefined);
    public readonly selectedItems = signal<DropdownValue<T>[]>([]);
    private readonly isSystemUpward = signal(false);
    private readonly menuMaxHeight = signal<number | undefined>(undefined);
    public readonly isUpwardClass = computed(() => this.isSystemUpward());
    public readonly menuMaxHeightPx = computed(() => this.menuMaxHeight());
    private readonly isFocused = signal(false);
    private readonly keepOpen = signal(false);
    public readonly hasItems = computed(() => this.itemComponents().length > 0);
    public readonly valueChange = output<T | undefined>();

    public constructor() {
        super();
        this.classes.register('fluid', 'disabled')
            .registerFixed('selection', 'dropdown');
        effect(() => this.classes.set('fluid', this.fluid()));
        effect(() => this.classes.set('disabled', this.disabled()));
        effect(() => this.refreshInverted(DropdownComponent.defaults.inverted()));
        // Locked while the menu is open: closes it, and drops free text not taken over yet instead of writing it as the value
        effect(() => {
            if (!this.isLocked()) {
                return;
            }
            untracked(() => {
                if (!this.isMenuVisible()) {
                    return;
                }
                this.filter.set(undefined);
                this.close();
            });
        });
        this.dropDownSelectionService.selected.pipe(takeUntil(this.destroy)).subscribe(event => this.select(event));
        this.dropDownSelectionService.pressed.pipe(takeUntil(this.destroy)).subscribe(pressed => pressed ? this.itemMouseDown() : this.itemMouseUp());
        // External [value]/[items] changes drive the same selection logic the old setters did.
        // untracked() keeps select()'s many signal reads/writes from registering as effect dependencies.
        effect(() => {
            const value = this.valueInput();
            untracked(() => this.setValue(value));
        });
        effect(() => {
            const items = this.itemsInput();
            untracked(() => this.setItems(items));
        });
        effect(() => {
            const items = this.itemComponents();
            untracked(() => this.refreshItems(items));
        });
        // Re-apply the requested [value] once a matching item exists. Projected items (and their
        // [value] inputs) can resolve after the dropdown is created — e.g. a preselected value in a
        // freshly opened modal — which would otherwise leave select() with no match and the value cleared.
        // An item's [value] is a required input that can itself still be unresolved on the very
        // same change-detection pass contentChildren() first reports it (NG0950) — readItemValue()
        // tolerates that; the signal read still registers as an effect dependency, so this effect
        // simply re-runs once the item's value is actually set.
        effect(() => {
            const itemValues = new Set(this.itemComponents().map(item => DropdownComponent.readItemValue(item)));
            untracked(() => {
                const requested = this.valueInput();
                if (requested !== undefined && this.value() !== requested && itemValues.has(requested)) {
                    this.select(requested);
                }
            });
        });
    }

    // See the comment above this method's only caller — swallows the NG0950 a required [value]
    // input throws when read before it's been bound yet, treating that item as valueless for
    // this pass rather than crashing the whole dropdown.
    private static readItemValue(item: DropdownItemComponent): unknown {
        try {
            return item.value();
        }
        catch {
            return undefined;
        }
    }

    public override ngOnInit(): void {
        super.ngOnInit();
        this.zone.runOutsideAngular(() =>
            fromEvent(globalThis, 'scroll', { capture: true }).pipe(
                filter(event => this.isActive() && event.target instanceof HTMLElement && this.elementRef.nativeElement !== event.target && !this.elementRef.nativeElement.contains(event.target)),
                takeUntil(this.destroy)
            ).subscribe(() => this.zone.run(() => this.close())));
    }

    public focus(): void {
        // Ignore focus/blur of window
        if (this.isFocused()) {
            return;
        }
        this.open();
        setTimeout(() => this.isFocused.set(true), this.animationDuration());
    }

    public blur(): void {
        // Ignore focus/blur of window
        const inputElement = this.inputElement();
        if (document.activeElement === this.elementRef.nativeElement || inputElement && document.activeElement === inputElement.nativeElement || this.keepOpen()) {
            return;
        }
        this.isFocused.set(false);
        this.close();
    }

    public toggle(): void {
        if (this.isFocused() && this.isMenuVisible() && !this.search()) {
            this.close();
        }
        else {
            this.open();
        }
    }

    protected onKeyDown(event: KeyboardEvent): void {
        if (this.isLocked()) {
            return;
        }
        if (event.code === 'ArrowUp') {
            event.preventDefault();
            event.stopPropagation();
            const index = this.selectedIndex();
            this.selectIndex(index === undefined ? 0 : index - 1);
            this.open();
        }
        else if (event.code === 'ArrowDown') {
            event.preventDefault();
            event.stopPropagation();
            const index = this.selectedIndex();
            this.selectIndex(index === undefined ? 0 : index + 1);
            this.open();
        }
        else if (event.code === 'Enter' || event.code === 'Space') {
            const index = this.selectedIndex();
            if (index !== undefined && index >= 0) {
                event.preventDefault();
                event.stopPropagation();
                const component = this.itemComponents()[index];
                this.select(DropdownComponent.readItemValue(component));
                this.close();
            }
            else {
                const filteredComponents = this.itemComponents().filter(component => !component.filteredOut());
                if (filteredComponents.length === 1) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.select(DropdownComponent.readItemValue(filteredComponents[0]));
                    this.close();
                }
            }
        }
        else if (event.code === 'Backspace') {
            const lastSelectedItem = this.selectedItems().at(-1);
            if (lastSelectedItem && this.multiple()) {
                event.preventDefault();
                event.stopPropagation();
                this.deselect(lastSelectedItem);
            }
        }
        else if (event.code === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.filter.set(undefined);
            this.onFilter();
            this.close();
        }
        else if (event.code === 'Tab') {
            const index = this.selectedIndex();
            if (index !== undefined && index >= 0) {
                const component = this.itemComponents()[index];
                this.select(DropdownComponent.readItemValue(component));
            }
            else {
                const filteredComponents = this.itemComponents().filter(component => !component.filteredOut());
                if (filteredComponents.length === 1) {
                    this.select(DropdownComponent.readItemValue(filteredComponents[0]));
                }
            }
        }
    }

    protected deleteClick(item: DropdownValue<T>, event: MouseEvent): void {
        event.preventDefault();
        if (this.isLocked()) {
            return;
        }
        this.deselect(item);
    }

    public open(): void {
        if (this.isMenuVisible() || this.isLocked()) {
            return;
        }
        if (this.search()) {
            this.inputElement()?.nativeElement.focus();
        }
        this.isHidden.set(true);
        this.isLoading.set(true);
        this.isSystemUpward.set(false);
        this.menuMaxHeight.set(undefined);
        // Wait for rendering complete
        setTimeout(() => {
            const hostBounds = this.elementRef.nativeElement.getBoundingClientRect();
            const clip = this.getClippingBounds(this.elementRef.nativeElement);
            const spaceBelow = clip.bottom - hostBounds.bottom;
            const spaceAbove = hostBounds.top - clip.top;
            const isUpward = spaceBelow < DropdownComponent.upwardThreshold && spaceAbove > spaceBelow;
            this.isSystemUpward.set(isUpward);
            const available = (isUpward ? spaceAbove : spaceBelow) - DropdownComponent.viewportMargin;
            const menu = this.menuElement()?.nativeElement;
            const defaultMaxHeight = menu ? Number.parseFloat(globalThis.getComputedStyle(menu).maxHeight) : NaN;
            // Only override the stylesheet default when our viewport-fit cap is stricter.
            this.menuMaxHeight.set(Number.isFinite(defaultMaxHeight) && defaultMaxHeight > 0 && defaultMaxHeight <= available
                ? undefined
                : Math.max(0, available));

            this.isLoading.set(false);
            this.isHidden.set(false);

            // Wait for rendering complete
            setTimeout(() => {
                this.isActive.set(true);
                this.isMenuVisible.set(true);
                this.isSlidingIn.set(true);
                this.isSlidingOut.set(false);
            });
        });
    }

    public close(): void {
        this.isSlidingIn.set(false);
        this.isSlidingOut.set(true);
        this.isActive.set(false);
        const filterValue = this.filter();
        if (filterValue && this.allowFreeText() && (this.selectedIndex() === -1 || this.selectedIndex() === undefined)) {
            this.setValue(filterValue);
            this.valueChange.emit(this.value());
        }
        this.filter.set(undefined);
        this.onFilter();
        this.keepOpen.set(false);
        setTimeout(() => {
            this.isMenuVisible.set(false);
            this.isSlidingOut.set(false);
        }, this.animationDuration());
    }

    // Mirrors the former `value` setter: dedupe against the current value, then run selection.
    private setValue(value: unknown): void {
        value ??= undefined;
        if (this.valueState() === value) {
            return;
        }
        this.valueState.set(value as T | undefined);
        this.select(value);
    }

    // Mirrors the former `items` setter.
    private setItems(value: DropdownValue<T>[] | null | undefined): void {
        value ??= undefined;
        if (this.itemsState() === value) {
            return;
        }
        this.itemsState.set(value);
        this.select(this.value());
    }

    protected select(value: unknown): void {
        const previousValue = this.valueState();
        const components = this.itemComponents();
        if (this.items()?.length && !components.length) {
            return;
        }
        this.isDefault.set(value === undefined || value === null || value === '');
        if (!components.length) {
            this.selectedItem.set(undefined);
            this.selectedItems.set([]);
            this.setValue(value);
            this.filter.set(undefined);
            return;
        }
        let component = components.find(x => DropdownComponent.readItemValue(x) === value);
        if (this.selectFirst()) {
            // The selectFirst() fallback below picks an item that was never checked by the find()
            // above, so its value has never been safely read yet — readItemValue() again here,
            // not a direct .value(), for the same NG0950-tolerance reason.
            component ??= components[0];
        }
        const componentValue = component ? DropdownComponent.readItemValue(component) : undefined;
        if (this.allowFreeText()) {
            this.setValue(componentValue ?? value);
        }
        else if (this.search() && this.filter()) {
            this.filter.set(undefined);
            this.onFilter();
            this.setValue(componentValue);
        }
        else {
            this.setValue(componentValue);
        }
        if (component && this.valueState() !== previousValue) {
            this.valueChange.emit(this.value());
        }
        this.selectedIndex.set(component ? components.indexOf(component) : undefined);
        if (component && this.multiple()) {
            this.selectedItem.set(undefined);
            // TODO: Implement
            // this.selectedItems.push(item);
            // item.filtered = true;
        }
        else {
            const items = this.items();
            this.selectedItem.set(items ? items.find(item => item.value === value) : new DropdownValue(value as T));
        }
        if (!this.multiple()) {
            this.close();
        }
        // HACK: This is a dirty hack, but currently i found no other solution. If you have a solution please create an issue
        setTimeout(() => {
            const textElement = this.textElement();
            if (!textElement) {
                return;
            }
            // eslint-disable-next-line unicorn/prefer-dom-node-html-methods -- copies the rendered item as is, setHTML() would sanitize it
            textElement.nativeElement.innerHTML = component?.element.nativeElement.innerHTML ?? '';
        });
        // HACK-END
    }

    protected deselect(item: DropdownValue<T>): void {
        const items = this.selectedItems();
        const index = items.indexOf(item);
        if (index !== -1) {
            this.selectedItems.set(items.filter((_, itemIndex) => itemIndex !== index));
        }
        if (this.selectedItems().length === 0) {
            this.isDefault.set(true);
        }
    }

    protected selectIndex(index: number): void {
        const components = this.itemComponents();
        this.selectedIndex.set(Math.max(0, Math.min(index, components.length - 1)));
        for (const [itemIndex, item] of components.entries()) {
            item.select(itemIndex === this.selectedIndex());
        }
    }

    protected onFilter(): void {
        const components = this.itemComponents();
        for (const item of components) {
            item.filteredOut.set(this.isItemFilteredOut(item));
        }
        const filteredItems = components.filter(item => !item.filteredOut());
        if (filteredItems.length === 1) {
            this.selectedIndex.set(components.indexOf(filteredItems[0]));
        }
        else if (this.selectedIndex() !== undefined && !filteredItems.includes(components[this.selectedIndex()!])) {
            this.selectedIndex.set(components.indexOf(filteredItems[0]));
        }
        this.isFiltered.set(!!this.filter());
        // TODO: Filter content children
    }

    private isItemFilteredOut(item: DropdownItemComponent): boolean {
        const filterValue = this.filter();
        if (!filterValue) {
            return false;
        }
        const caseInsensitiveFilter = filterValue.toLowerCase();
        const filterAction: (value: string | undefined) => boolean = this.filterType() === 'contains'
            ? value => !!value && !value.toLowerCase().includes(caseInsensitiveFilter)
            : value => !!value && !value.toLowerCase().startsWith(caseInsensitiveFilter);
        const textContainsFilter = !this.filterText() || filterAction(item.element.nativeElement.innerText.trim());
        const valueValue = DropdownComponent.readItemValue(item);
        const valueContainsFilter = !this.filterValue() || filterAction(valueValue && typeof valueValue.toString === 'function' ? valueValue.toString() : undefined);
        return textContainsFilter && valueContainsFilter;
    }

    private refreshItems(items: DropdownItemComponent[]): void {
        const selectedIndex = this.selectedIndex();
        const selectedItem = selectedIndex === undefined ? undefined : items[selectedIndex];
        const selectedValue = selectedItem ? DropdownComponent.readItemValue(selectedItem) : undefined;
        if (selectedIndex === undefined || selectedValue !== this.value()) {
            timer(0).pipe(this.takeUntilDestroy()).subscribe(() => this.select(this.value()));
        }
    }

    // A mousedown on an item moves the focus out of the search input (items are not focusable): without keepOpen, blur()
    // would start closing the menu, and the item slides away before the button is released, so the click misses it
    private itemMouseDown(): void {
        this.keepOpen.set(true);
        // this.select(item);
        setTimeout(() => {
            if (this.search()) {
                this.inputElement()?.nativeElement.focus();
            }
            else {
                this.elementRef.nativeElement.focus();
            }
        });
    }

    private itemMouseUp(): void {
        this.keepOpen.set(false);
    }

    /**
     * Intersects the viewport with every scrolling/clipping ancestor so the dropdown
     * fits inside the visible area even when an outer container clips it.
     */
    private getClippingBounds(element: HTMLElement): { top: number; bottom: number } {
        let top = 0;
        let bottom = window.innerHeight;
        let node: HTMLElement | null = element.parentElement;
        while (node && node !== document.body && node !== document.documentElement) {
            const style = globalThis.getComputedStyle(node);
            const overflowY = style.overflowY;
            const clipsY = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden' || overflowY === 'clip';
            if (clipsY) {
                const rect = node.getBoundingClientRect();
                if (rect.top > top) {
                    top = rect.top;
                }
                if (rect.bottom < bottom) {
                    bottom = rect.bottom;
                }
            }
            node = node.parentElement;
        }
        return { top, bottom };
    }
}
