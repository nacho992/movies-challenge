import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';

import type { Video } from '../../../../domain/models/media.model';

@Component({
  selector: 'app-trailer-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="trailer-dialog__panel">
      <div class="trailer-dialog__header">
        <h2 class="trailer-dialog__title">{{ video.name }}</h2>
        <button
          type="button"
          class="btn btn--ghost btn--icon"
          (click)="close()"
          aria-label="Cerrar"
        >
          ✕
        </button>
      </div>

      <iframe
        class="trailer-dialog__frame"
        [src]="url()"
        [title]="video.name"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen
      ></iframe>
    </div>
  `,
})
export class TrailerDialogComponent {
  protected readonly video = inject<Video>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly url = computed<SafeResourceUrl>(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${this.video.key}`,
    ),
  );

  protected close(): void {
    this.dialogRef.close();
  }
}
