import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';

interface MorphChar {
  id: string;
  value: string;
  index: number;
}

interface MorphWord {
  id: string;
  chars: readonly MorphChar[];
}

/**
 * Cycling "AI is thinking" copy rendered with a per-character morph.
 *
 * The backend exposes a single generation state; the variants only make the
 * wait feel alive and always describe that same state. The visual characters
 * are hidden from assistive tech and a stable text node carries the current
 * phrase for screen readers.
 */
@Component({
  selector: 'app-ai-morph-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ai-morph-text">
      <span class="ai-morph-text__sr">{{ currentPhrase() }}</span>
      <span class="ai-morph-text__visual" aria-hidden="true">
        @for (word of words(); track word.id) {
          <span class="ai-morph-text__word">
            @for (char of word.chars; track char.id) {
              <span class="ai-morph-text__char" [style.animation-delay.ms]="char.index * 16">
                {{ char.value }}
              </span>
            }
          </span>
        }
      </span>
    </span>
  `,
  styleUrl: './ai-morph-text.component.scss',
})
export class AiMorphTextComponent {
  readonly phrases = input.required<readonly string[]>();
  readonly intervalMs = input(3200);

  private readonly index = signal(0);

  protected readonly currentPhrase = computed(() => {
    const phrases = this.phrases();
    if (!phrases.length) {
      return '';
    }
    return phrases[this.index() % phrases.length] ?? '';
  });

  protected readonly words = computed<readonly MorphWord[]>(() => {
    const phrase = this.currentPhrase();
    const phraseIndex = this.index();
    let offset = 0;

    return phrase
      .split(' ')
      .filter((word) => word.length > 0)
      .map((word, wordIndex) => ({
        id: `${phraseIndex}-${wordIndex}`,
        chars: Array.from(word).map((value, charIndex) => ({
          id: `${phraseIndex}-${wordIndex}-${charIndex}`,
          value,
          index: offset++,
        })),
      }));
  });

  constructor() {
    effect((onCleanup) => {
      const length = this.phrases().length;
      const interval = this.intervalMs();
      if (length < 2) {
        return;
      }
      const timer = setInterval(() => {
        this.index.update((value) => (value + 1) % length);
      }, interval);
      onCleanup(() => clearInterval(timer));
    });
  }
}
