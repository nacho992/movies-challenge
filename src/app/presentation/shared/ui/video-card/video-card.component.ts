import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Backdrop-style video card used by the home trailer row and the details
 * trailer tab so both share the same card language.
 */
@Component({
  selector: 'app-video-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './video-card.component.html',
  styleUrl: './video-card.component.scss',
})
export class VideoCardComponent {
  readonly image = input.required<string>();
  readonly title = input.required<string>();
  readonly meta = input('');
  readonly playLabel = input.required<string>();
  readonly loading = input(false);
  readonly blocked = input(false);
  readonly playVideo = output<void>();
}
