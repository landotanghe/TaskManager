import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { QuestStore } from '../../data/quest-store';

@Component({
  selector: 'app-hud',
  imports: [MatProgressBarModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="sticky top-0 z-10 flex items-center gap-4 px-4 md:px-6 py-3
             bg-[#0d0b14]/90 backdrop-blur border-b border-[var(--ql-border)]"
    >
      <a routerLink="/profile" class="flex items-center gap-2 no-underline text-inherit" aria-label="Profile">
        <span
          class="grid place-items-center w-10 h-10 rounded-full bg-violet-700 font-black text-white
                 ring-2 ring-violet-400/50"
        >{{ level().level }}</span>
      </a>
      <div class="flex-1 min-w-0">
        <div class="flex justify-between text-xs text-zinc-400 mb-1">
          <span>Lv {{ level().level }}</span>
          <span>{{ level().xpIntoLevel }} / {{ level().xpForNext }} XP</span>
        </div>
        <mat-progress-bar mode="determinate" [value]="percent()" />
      </div>
      <div class="flex items-center gap-1 font-semibold text-[var(--ql-gold)]" aria-label="Gold">
        <span>🪙</span><span>{{ totals().gold }}</span>
      </div>
    </header>
  `,
})
export class Hud {
  private readonly store = inject(QuestStore);
  protected readonly level = this.store.level;
  protected readonly totals = this.store.totals;
  protected readonly percent = computed(() => (100 * this.level().xpIntoLevel) / this.level().xpForNext);
}
