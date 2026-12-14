import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { QuestStore } from '../../data/quest-store';
import { Goal, GOAL_LEVELS } from '../../domain/model';
import { rootGoalOf } from '../../domain/tree';
import { GoalActions } from '../../shared/goal-actions.service';
import { LEVEL_LABEL } from '../../shared/goal-form-dialog.component';
import { GoalTreeNode } from './goal-tree-node.component';

@Component({
  selector: 'app-quest-map-page',
  imports: [MatButtonModule, RouterLink, GoalTreeNode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between mb-4">
      <h1 class="text-2xl font-semibold m-0">Quest Map</h1>
      <button mat-flat-button (click)="actions.create('long', null)">
        <span class="material-symbols-outlined align-middle">add</span> New long-term goal
      </button>
    </div>

    @for (goal of roots(); track goal.id) {
      <section class="ql-panel px-2 mb-3">
        <app-goal-tree-node [goal]="goal" [today]="today()" />
      </section>
    } @empty {
      <div class="ql-panel p-8 text-center text-zinc-400 mb-4">
        No quests yet. Start with a long-term goal — something you want to achieve this year or beyond.
      </div>
    }

    @if (unlinked().length > 0) {
      <section class="ql-panel p-3 mb-4">
        <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-2">Unlinked</h2>
        @for (goal of unlinked(); track goal.id) {
          <div class="flex items-center gap-2 py-1">
            <a [routerLink]="['/quests', goal.id]" class="flex-1 truncate text-inherit">{{ goal.title }}</a>
            <span class="text-xs text-zinc-500">{{ levelLabel[goal.level] }}</span>
            <button mat-button (click)="actions.move(goal)">Move to…</button>
          </div>
        }
      </section>
    }

    @if (hallOfFame().length > 0) {
      <section class="ql-panel p-3 mb-4">
        <button
          mat-button
          class="!px-0"
          (click)="showFame.set(!showFame())"
          [attr.aria-expanded]="showFame()"
        >
          🏆 Hall of Fame · {{ hallOfFame().length }}
        </button>
        @if (showFame()) {
          @for (group of fameByLevel(); track group.level) {
            <h3 class="text-xs uppercase tracking-wider text-zinc-500 mt-3 mb-1">{{ levelLabel[group.level] }}</h3>
            @for (goal of group.goals; track goal.id) {
              <div class="flex items-center gap-2 py-1">
                <span>{{ icon(goal) }}</span>
                <a [routerLink]="['/quests', goal.id]" class="flex-1 truncate text-inherit">{{ goal.title }}</a>
                <span class="text-xs text-zinc-500">{{ goal.completedAt?.slice(0, 10) }}</span>
              </div>
            }
          }
        }
      </section>
    }
  `,
})
export class QuestMapPage {
  private readonly store = inject(QuestStore);
  protected readonly actions = inject(GoalActions);
  protected readonly levelLabel = LEVEL_LABEL;
  protected readonly today = this.store.today;
  protected readonly showFame = signal(false);

  protected readonly roots = computed(() =>
    this.store.goals().filter((g) => g.level === 'long' && !g.completedAt),
  );
  protected readonly unlinked = computed(() =>
    this.store.goals().filter((g) => g.level !== 'long' && g.parentId === null && !g.completedAt),
  );
  protected readonly hallOfFame = computed(() =>
    this.store
      .goals()
      .filter((g) => g.completedAt)
      .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)),
  );
  protected readonly fameByLevel = computed(() =>
    GOAL_LEVELS.map((level) => ({ level, goals: this.hallOfFame().filter((g) => g.level === level) })).filter(
      (group) => group.goals.length > 0,
    ),
  );

  protected icon(goal: Goal): string {
    return rootGoalOf(goal.id, this.store.index())?.icon ?? '🏅';
  }
}
