import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, input, OnInit, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AttachedDirective } from '../../../directives/attached.directive';
import { FallbackForDirective } from '../../../directives/fallback-for.directive';
import { Math2 } from '../../../helpers/math2';
import { toBoolean } from '../../../helpers/to-boolean';
import { IconComponent } from '../../icon/icon.component';
import { InputBaseComponent } from '../input-base.component';

/** Holding an up / down button: pause before it starts repeating, then the time between two steps, in ms (as the browser's own spin buttons). */
const stepRepeatDelay = 400;
const stepRepeatInterval = 60;

@Component({
    selector: 'm-numeric-input',
    templateUrl: './numeric-input.component.html',
    styleUrls: ['./numeric-input.component.scss'],
    imports: [IconComponent, FallbackForDirective, FormsModule, NgTemplateOutlet],
    providers: [...InputBaseComponent.providers],
    hostDirectives: [AttachedDirective.default],
    host: {
        '[class.stepper]': 'hasStepper()',
        '[class.sized]': 'contentChars() !== undefined',
        '[style.--m-numeric-input-chars]': 'contentChars()',
        '[class.referenced]': 'referencePosition() !== undefined',
        '[style.--_range-value]': 'valuePosition()',
        '[style.--_range-reference]': 'referencePosition()'
    }
})
export class NumericInputComponent extends InputBaseComponent implements OnInit {
    // eslint-disable-next-line unicorn/no-null
    protected readonly internalValue = signal<number | null>(null);
    protected readonly valueState = signal<number | undefined>(undefined);
    public readonly default = input(0);
    public readonly min = input<number>();
    public readonly max = input<number>();
    public readonly zeroText = input<string>();
    public readonly range = input(false, { transform: toBoolean });
    public readonly type = computed<'number' | 'range'>(() => this.range() ? 'range' : 'number');
    /**
     * On a slider (`range`): a value to compare with, e.g. the default the value departs from. It is drawn as a grey mark
     * and fill under the slider's own fill. Ignored without `range`.
     */
    public readonly reference = input<number>();
    /**
     * Where the value sits on a slider, from 0 to 1: the end of the track's fill. It follows the thumb. Without a value the
     * browser puts the thumb in the middle (see `emptyRangeValue`), not at `default`, so the fill does the same.
     */
    protected readonly valuePosition = computed(() => this.range() ? this.toRangePosition(this.value() ?? this.emptyRangeValue()) : undefined);
    /** Where the reference sits on a slider, from 0 to 1. */
    protected readonly referencePosition = computed(() => {
        const reference = this.reference();
        return reference !== undefined && this.range() ? this.toRangePosition(reference) : undefined;
    });
    /** Amount the up / down buttons (and the arrow keys) add or take away. */
    public readonly step = input(1);
    /** The up / down buttons replace the browser's own spin buttons; not on a slider (`range`) or a read-only field. */
    protected readonly hasStepper = computed(() => !this.range() && !this.readonly());
    /** The number stepping starts from: the value; in an empty field a numeric placeholder, else `default`. */
    private readonly stepBase = computed(() => {
        const value = this.value();
        if (value !== undefined) {
            return value;
        }
        const placeholder = this.placeholder()?.trim();
        const placeholderNumber = placeholder ? Number(placeholder) : NaN;
        return Number.isFinite(placeholderNumber) ? placeholderNumber : this.default();
    });
    protected readonly canStepUp = computed(() => !this.disabled() && (this.max() === undefined || this.stepBase() < (this.max() ?? 0)));
    private stepTimer: ReturnType<typeof setTimeout> | undefined;
    protected readonly canStepDown = computed(() => !this.disabled() && (this.min() === undefined || this.stepBase() > (this.min() ?? 0)));
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly valueInput = input<number | undefined>(undefined, { alias: 'value' });
    // eslint-disable-next-line @angular-eslint/no-input-rename
    public readonly numberInput = input<number | undefined>(undefined, { alias: 'number' });
    public readonly value = computed(() => this.valueState());
    public readonly number = computed(() => this.valueState() ?? this.default());
    protected readonly placeholderInternal = computed(() => {
        const zeroText = this.zeroText();
        return zeroText && this.value() === 0 ? zeroText : this.placeholder() ?? '';
    });
    /**
     * How many characters the longest allowed value takes, once `min` and `max` bound it: sign and whole digits of the
     * wider bound, plus the step's decimals. A placeholder that is longer still wins, so it is not cut off. Undefined
     * without both bounds (or on a slider), where the field keeps the browser's default width.
     */
    protected readonly contentChars = computed(() => {
        const min = this.min();
        const max = this.max();
        if (min === undefined || max === undefined || this.range()) {
            return undefined;
        }
        const decimals = String(this.step()).split('.', 2)[1]?.length ?? 0;
        const digits = Math.max(this.countWholeChars(min), this.countWholeChars(max)) + (decimals > 0 ? decimals + 1 : 0);
        return Math.max(digits, this.placeholderInternal().length);
    });
    public readonly valueChange = output<number | undefined>();
    public readonly numberChange = output<number>();

    public constructor() {
        super();
        inject(DestroyRef).onDestroy(() => this.stopStepping());
        effect(onCleanup => {
            const element = this.inputElement?.nativeElement;
            if (!element) {
                return;
            }
            const onWheel = (event: WheelEvent): void => this.onWheel(event, element);
            // Not passive: a focused field takes the wheel away from the page
            element.addEventListener('wheel', onWheel, { passive: false });
            onCleanup(() => element.removeEventListener('wheel', onWheel));
        });
        // [value] flows into the shared state (normalising the display); [number] is guarded so an unbound alias can't clobber [value].
        effect(() => {
            const value = this.valueInput();
            untracked(() => this.applyValue(value));
        });
        effect(() => {
            const value = this.numberInput();
            untracked(() => {
                if (value !== undefined) {
                    this.applyValue(value);
                }
            });
        });
    }

    public override ngOnInit(): void {
        super.ngOnInit();
        // Set internal value on blur to ensure a invalid value is overwritten
        this.blur.subscribe(() => this.setInternalValue(this.value()));
        this.keyDown.subscribe(event => this.onKeyDown(event));
    }

    protected onInternalChange(rawValue: string | number | null | undefined): void {
        let value = typeof rawValue === 'string' ? rawValue === '' ? undefined : Number.parseFloat(rawValue) : rawValue ?? undefined;
        this.setInternalValue(value);
        value = value == undefined || Number.isNaN(value) ? undefined : Math2.keepInRange(this.min(), value, this.max());
        if (value === this.value()) {
            return;
        }
        this.valueState.set(value);
        this.valueChange.emit(this.value());
        this.numberChange.emit(this.number());
    }

    /** Steps once on press, then, while the button is held, repeatedly: after a pause, then quickly, until `min` / `max`. */
    protected startStepping(event: PointerEvent, direction: 1 | -1): void {
        if (event.button !== 0) {
            return;
        }
        // keeps the focus in the field; the capture delivers the release even when the pointer has left the button
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.stopStepping();
        this.stepBy(direction);
        const repeat = (delay: number): void => {
            this.stepTimer = setTimeout(() => {
                if (!(direction === 1 ? this.canStepUp() : this.canStepDown())) {
                    this.stopStepping();
                    return;
                }
                this.stepBy(direction);
                repeat(stepRepeatInterval);
            }, delay);
        };
        repeat(stepRepeatDelay);
    }

    protected stopStepping(): void {
        clearTimeout(this.stepTimer);
        this.stepTimer = undefined;
    }

    /** Adds `direction` × `step` to the value (see `stepBase` for an empty one), rounded to the step's decimals so 0.1 + 0.2 stays 0.3. */
    protected stepBy(direction: 1 | -1): void {
        const step = this.step();
        const base = this.stepBase();
        const decimals = Math.max(String(step).split('.', 2)[1]?.length ?? 0, String(base).split('.', 2)[1]?.length ?? 0);
        const value = Number((base + direction * step).toFixed(decimals));
        this.onInternalChange(Math2.keepInRange(this.min(), value, this.max()));
    }

    // Always handled here, not only for an empty field: browsers differ on whether the wheel steps a number field at all,
    // so this way it behaves the same everywhere, and preventDefault keeps a browser's own stepping from adding a second step.
    private onWheel(event: WheelEvent, element: HTMLInputElement): void {
        if (document.activeElement !== element || !this.hasStepper() || element.validity.badInput || event.deltaY === 0) {
            return;
        }
        event.preventDefault();
        this.stepBy(event.deltaY < 0 ? 1 : -1);
    }

    // The browser steps an empty field from 0 and knows nothing of `stepBase`, so the first arrow key is handled here, as the
    // buttons do it. From then on the field has a value and the browser's own stepping takes over. A field with text the
    // browser can't read also reports an empty value (badInput): that one stays with the browser.
    private onKeyDown(event: KeyboardEvent): void {
        if ((event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || !this.hasStepper()) {
            return;
        }
        const element = event.target as HTMLInputElement;
        if (element.value !== '' || element.validity.badInput) {
            return;
        }
        event.preventDefault();
        this.stepBy(event.key === 'ArrowUp' ? 1 : -1);
    }

    /**
     * Where the browser shows the thumb of an empty slider (HTML's default value of a range input): halfway between `min`
     * and `max`, moved to the nearest step from `min` (the higher one on a tie), never past `max`.
     */
    private emptyRangeValue(): number {
        const min = this.min() ?? 0;
        const max = this.max() ?? 100;
        if (max <= min) {
            return min;
        }
        const step = this.step();
        if (!(step > 0)) {
            return min + (max - min) / 2;
        }
        const value = min + Math.round((max - min) / 2 / step) * step;
        return value > max ? value - step : value;
    }

    /** A value's place on the slider, from 0 to 1; without `min` / `max` the browser's own 0 and 100 apply. */
    private toRangePosition(value: number): number {
        const min = this.min() ?? 0;
        const max = this.max() ?? 100;
        return max > min ? Math2.keepInRange(0, (value - min) / (max - min), 1) : 0;
    }

    /** Sign and digits before the decimal point; `-0.5` takes two (`-0`). */
    private countWholeChars(value: number): number {
        return (value < 0 ? 1 : 0) + String(Math.trunc(Math.abs(value))).length;
    }

    // Mirrors the old `value` setter: normalise the display only when the value actually changes, then store it (without emitting).
    private applyValue(value: number | undefined): void {
        if (value != this.valueState()) {
            this.setInternalValue(value);
        }
        this.valueState.set(value);
    }

    private setInternalValue(value: number | null | undefined): void {
        if (value === 0 && this.zeroText()) {
            // Use null to avoid strange input behaviour with undefined values (e.g. input of negative values requires two minus signs to work)
            // eslint-disable-next-line no-null/no-null
            this.internalValue.set(null);
            return;
        }
        // Use null to avoid strange input behaviour with undefined values (e.g. input of negative values requires two minus signs to work)
        // eslint-disable-next-line no-null/no-null
        this.internalValue.set(value ?? null);
    }
}
