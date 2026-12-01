import { InteropObservable, Subject, Subscribable } from 'rxjs';

export class AsyncAction implements InteropObservable<void> {
    private readonly subject = new Subject<void>();
    public readonly event = this.subject.asObservable();

    public done(): void {
        this.subject.next();
        this.subject.complete();
    }

    /** Ends the action without a result: completes without emitting, so no success or error follows. */
    public cancel(): void {
        this.subject.complete();
    }

    public error(message?: string): void {
        this.subject.error(message);
    }

    public [Symbol.observable](): Subscribable<void> {
        return this.subject;
    }
}
