import { provideZonelessChangeDetection } from '@angular/core';

/** Extra providers applied to every TestBed in the Vitest runner. */
export default [provideZonelessChangeDetection()];
