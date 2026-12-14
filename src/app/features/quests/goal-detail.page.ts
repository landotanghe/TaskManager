import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { QuestStore } from '../../data/quest-store';
import { todayIso } from '../../domain/dates';
import { Goal } from '../../domain/model';
import { canSuggestCompletion, goalProgress, isOverdue, rootGoalOf } from '../../domain/tree';
import { GoalActions } from '../../shared/goal-actions.service';
import { LEVEL_LABEL } from '../../shared/goal-form-dialog.component';
import { TaskActions } from '../../shared/task-actions.service';
import { TaskRow } from '../../shared/task-row.component';
import { GoalTreeNode } from './goal-tree-node.component';

@Component({
  selector: 'app-goal-detail-page',
  imports: [MatButtonModule, MatProgressBarModule, RouterLink, GoalTreeNode, TaskRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (goal(); as goal) {
      <nav class="text-sm text-zinc-400 mb-2 flex flex-wrap gap-1" aria-label="Breadcrumb">
        <a routerLink="/quests" class="text-zinc-400">Quest Map</a>
        @for (a of ancestors(); track a.id) {
          <span>›</span><a [routerLink]="['/quests', a.id]" class="text-zinc-400">{{ a.title }}</a>
        }
      </nav>

      <div class="ql-panel p-4 mb-4 border-l-4" [style.border-left-color]="root()?.color ?? '#52525b'">
        <div class="text-xs uppercase tracking-wider text-zinc-400">{{ levelLabel[goal.level] }}</div>
        <h1 class="text-2xl font-semibold m-0 mb-1">
          {{ root()?.icon }} {{ goal.title }}
          @if (goal.completedAt) {
            <span class="text-base text-[var(--ql-gold)]">🏆 Completed {{ goal.completedAt.slice(0, 10) }}</span>
          }
        </h1>
        @if (goal.targetDate) {
          <div class="text-sm text-zinc-400" [style.color]="overdue() ? 'var(--ql-danger)' : null">
            {{ overdue() ? 'Overdue since' : 'Target' }} {{ goal.targetDate }}
          </div>
        }
        <div class="flex items-center gap-2 mt-3">
          @if (progress() !== null) {
            <mat-progress-bar class="flex-1" mode="determinate" [value]="progress()! * 100" />
            <span class="text-sm text-zinc-300">{{ percent() }}%</span>
          } @else {
            <span class="text-sm text-zinc-500">No objectives yet</span>
          }
        </div>
        @if (goal.notes) {
          <p class="whitespace-pre-wrap text-zinc-300 mt-3 mb-0">{{ goal.notes }}</p>
        }
        <div class="flex flex-wrap gap-2 mt-4">
          @if (goal.completedAt) {
            <button mat-stroked-button (click)="goalActions.uncomplete(goal)">Re-open</button>
          } @else {
            <button mat-flat-button (click)="goalActions.complete(goal)">Complete quest</button>
          }
          <button mat-stroked-button (click)="goalActions.edit(goal)">Edit</button>
          @if (goal.level !== 'long') {
            <button mat-stroked-button (click)="goalActions.move(goal)">Move to…</button>
          }
          <button mat-stroked-button class="!text-[var(--ql-danger)]" (click)="remove(goal)">Delete</button>
        </div>
      </div>

      @if (suggestCompletion()) {
        <div class="ql-panel p-4 mb-4 flex items-center gap-3 !border-[var(--ql-gold)]" role="status">
          <span class="text-2xl">✨</span>
          <span class="flex-1">All objectives done — complete this quest?</span>
          <button mat-flat-button (click)="goalActions.complete(goal)">Complete</button>
        </div>
      }

      <section class="ql-panel p-3">
        <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-2">Objectives</h2>
        @for (child of openChildGoals(); track child.id) {
          <app-goal-tree-node [goal]="child" [today]="today()" />
        }
        @for (task of visibleTasks(); track task.id) {
          <app-task-row [task]="task" [today]="today()" />
        }
        @if (completedTaskCount() > 0) {
          <button mat-button class="!text-xs" (click)="showCompleted.set(!showCompleted())">
            {{ showCompleted() ? 'Hide' : 'Show' }} completed tasks ({{ completedTaskCount() }})
          </button>
        }
        @for (child of doneChildGoals(); track child.id) {
          <div class="py-1 text-sm text-zinc-400">
            🏆 <a [routerLink]="['/quests', child.id]" class="text-zinc-400">{{ child.title }}</a>
          </div>
        }
        <button mat-button class="!text-zinc-400" (click)="addChild(goal)">
          <span class="material-symbols-outlined align-middle !text-base">add</span>
          {{ goal.level === 'short' ? 'Add task' : goal.level === 'long' ? 'Add mid-term goal' : 'Add short-term goal' }}
        </button>
      </section>
    } @else {
      <div class="ql-panel p-8 text-center">
        <p class="text-zinc-300">Quest not found.</p>
        <a routerLink="/quests" class="text-violet-300">Back to the Quest Map</a>
      </div>
    }
  `,
})
export class GoalDetailPage {
  readonly id = input.required<string>();

  private readonly store = inject(QuestStore);
  private readonly router = inject(Router);
  protected readonly goalActions = inject(GoalActions);
  private readonly taskActions = inject(TaskActions);
  protected readonly levelLabel = LEVEL_LABEL;
  protected readonly today = signal(todayIso());
  protected readonly showCompleted = signal(false);

  protected readonly goal = computed(() => this.store.index().goalsById.get(this.id()));
  protected readonly root = computed(() => rootGoalOf(this.id(), this.store.index()));
  protected readonly ancestors = computed(() => {
    const index = this.store.index();
    const chain: Goal[] = [];
    let parentId = this.goal()?.parentId ?? null;
    while (parentId) {
      const parent = index.goalsById.get(parentId);
      if (!parent) break;
      chain.unshift(parent);
      parentId = parent.parentId;
    }
    return chain;
  });
  protected readonly overdue = computed(() => {
    const goal = this.goal();
    return goal ? isOverdue(goal, this.today()) : false;
  });
  protected readonly progress = computed(() =>
    goalProgress(this.id(), this.store.index(), this.store.completedDates(), this.today()),
  );
  protected readonly percent = computed(() => Math.round((this.progress() ?? 0) * 100));
  protected readonly suggestCompletion = computed(() => canSuggestCompletion(this.id(), this.store.index()));
  private readonly childGoals = computed(() => this.store.index().childGoals.get(this.id()) ?? []);
  protected readonly openChildGoals = computed(() => this.childGoals().filter((g) => !g.completedAt));
  protected readonly doneChildGoals = computed(() => this.childGoals().filter((g) => g.completedAt));
  private readonly tasks = computed(() => this.store.index().childTasks.get(this.id()) ?? []);
  protected readonly completedTaskCount = computed(() => this.tasks().filter((t) => t.completedAt).length);
  protected readonly visibleTasks = computed(() =>
    this.showCompleted() ? this.tasks() : this.tasks().filter((t) => !t.completedAt),
  );

  protected addChild(goal: Goal): void {
    if (goal.level === 'short') void this.taskActions.create(goal.id);
    else void this.goalActions.create(goal.level === 'long' ? 'mid' : 'short', goal.id);
  }

  protected async remove(goal: Goal): Promise<void> {
    if (await this.goalActions.remove(goal)) await this.router.navigate(['/quests']);
  }
}
