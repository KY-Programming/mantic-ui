import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable()
export class DropDownSelectionService {
    private readonly selectedSubject = new Subject<unknown>();
    public readonly selected = this.selectedSubject.asObservable();
    private readonly pressedSubject = new Subject<boolean>();
    /** True while the mouse button is down on an item, false once it is released there */
    public readonly pressed = this.pressedSubject.asObservable();

    public select(value: unknown): void {
        this.selectedSubject.next(value);
    }

    public press(): void {
        this.pressedSubject.next(true);
    }

    public release(): void {
        this.pressedSubject.next(false);
    }
}
