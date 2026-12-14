import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { QuestStore } from '../../data/quest-store';
import { Goal, GoalLevel, IsoDate } from '../../domain/model';
import { goalProgress, isOverdue, rootGoalOf } from '../../domain/tree';
import { GoalActions } from '../../shared/goal-actions.service';
import { TaskActions } from '../../shared/task-actions.service';
import { TaskRow } from '../../shared/task-row.component';

const CHILD_LEVEL: Record<GoalLevel, GoalLevel | 'task'> = { long: 'mid', mid: 'short', short: 'task' };
const CHILD_LABEL: Record<GoalLevel, string> = { long: 'Add mid-term goal', mid: 'Add short-term goal', short: 'Add task' };

@Component({
  selector: 'app-goal-tree-node',
  imports: [MatButtonModule, MatProgressBarModule, RouterLink, TaskRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex items-start gap-2 py-2">
      <button
        mat-icon-button
        class="!w-8 !h-8 !p-1 shrink-0"
        (click)="expanded.set(!expanded())"
        [attr.aria-expanded]="expanded()"
        [attr.aria-label]="(expanded() ? 'Collapse ' : 'Expand ') + goal().title"
      >
        <span class="material-symbols-outlined">{{ expanded() ? 'expand_more' : 'chevron_right' }}</span>
      </button>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span
            class="inline-block w-2 h-5 rounded-sm shrink-0"
            [style.background]="root()?.color ?? '#52525b'"
          ></span>
          <a [routerLink]="['/quests', goal().id]" class="truncate font-medium text-inherit no-underline hover:underline">
            {{ goal().level === 'long' ? (goal().icon ?? '') + ' ' : '' }}{{ goal().title }}
          </a>
          @if (overdue()) {
            <span class="text-xs text-[var(--ql-danger)] whitespace-nowrap">Overdue</span>
          } @else if (goal().targetDate) {
            <span class="text-xs text-zinc-500 whitespace-nowrap">{{ goal().targetDate }}</span>
          }
        </div>
        <div class="flex items-center gap-2 mt-1">
          @if (progress() !== null) {
            <mat-progress-bar class="flex-1" mode="determinate" [value]="progress()! * 100" />
            <span class="text-xs text-zinc-400 w-10 text-right">{{ percent() }}%</span>
          } @else {
            <span class="text-xs text-zinc-500">No objectives yet</span>
          }
        </div>
      </div>
    </div>

    @if (expanded()) {
      <div class="ml-5 pl-3 border-l border-[var(--ql-border)]">
        @for (child of childGoals(); track child.id) {
          <app-goal-tree-node [goal]="child" [today]="today()" />
        }
        @if (goal().level === 'short') {
          @for (task of visibleTasks(); track task.id) {
            <app-task-row [task]="task" [today]="today()" />
          }
          @if (completedTaskCount() > 0) {
            <button mat-button class="!text-xs" (click)="showCompleted.set(!showCompleted())">
              {{ showCompleted() ? 'Hide' : 'Show' }} completed ({{ completedTaskCount() }})
            </button>
          }
        }
        <button mat-button class="!text-xs !text-zinc-400" (click)="addChild()">
          <span class="material-symbols-outlined align-middle !text-base">add</span> {{ childLabel() }}
        </button>
      </div>
    }
  `,
})
export class GoalTreeNode {
  readonly goal = input.required<Goal>();
  readonly today = input.required<IsoDate>();

  private readonly store = inject(QuestStore);
  private readonly goalActions = inject(GoalActions);
  private readonly taskActions = inject(TaskActions);

  protected readonly expanded = signal(true);
  protected readonly showCompleted = signal(false);

  protected readonly root = computed(() => rootGoalOf(this.goal().id, this.store.index()));
  protected readonly overdue = computed(() => isOverdue(this.goal(), this.today()));
  protected readonly progress = computed(() =>
    goalProgress(this.goal().id, this.store.index(), this.store.completedDates(), this.today()),
  );
  protected readonly percent = computed(() => Math.round((this.progress() ?? 0) * 100));
  protected readonly childGoals = computed(() =>
    (this.store.index().childGoals.get(this.goal().id) ?? []).filter((g) => !g.completedAt),
  );
  private readonly tasks = computed(() => this.store.index().childTasks.get(this.goal().id) ?? []);
  protected readonly completedTaskCount = computed(() => this.tasks().filter((t) => t.completedAt).length);
  protected readonly visibleTasks = computed(() =>
    this.showCompleted() ? this.tasks() : this.tasks().filter((t) => !t.completedAt),
  );
  protected readonly childLabel = computed(() => CHILD_LABEL[this.goal().level]);

  protected addChild(): void {
    const level = CHILD_LEVEL[this.goal().level];
    if (level === 'task') void this.taskActions.create(this.goal().id);
    else void this.goalActions.create(level, this.goal().id);
  }
}
