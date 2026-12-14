import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatMenuModule } from '@angular/material/menu';
import { QuestStore } from '../data/quest-store';
import { DIFFICULTY_XP, IsoDate, Task } from '../domain/model';
import { isDueOn, streak } from '../domain/recurrence';
import { isOverdue, rootGoalOf } from '../domain/tree';
import { TaskActions } from './task-actions.service';

@Component({
  selector: 'app-task-row',
  imports: [MatCheckboxModule, MatButtonModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div
      class="flex items-center gap-2 py-1 pl-1 pr-1 rounded-lg hover:bg-white/5 border-l-4"
      [style.border-left-color]="root()?.color ?? 'transparent'"
    >
      <mat-checkbox
        [checked]="done()"
        [disabled]="!dueToday()"
        (change)="actions.toggle(task())"
        [aria-label]="(done() ? 'Un-complete ' : 'Complete ') + task().title"
      />
      <div class="flex-1 min-w-0">
        <div class="truncate" [class.line-through]="done()" [class.text-zinc-500]="done()">
          {{ task().title }}
        </div>
        <div class="flex flex-wrap gap-x-3 text-xs text-zinc-400">
          @if (showParent() && parentTitle()) {
            <span>{{ root()?.icon }} {{ parentTitle() }}</span>
          }
          @if (overdue()) {
            <span class="text-[var(--ql-danger)]">Overdue · {{ task().dueDate }}</span>
          } @else if (task().dueDate) {
            <span>Due {{ task().dueDate }}</span>
          }
          @if (task().repeat) {
            <span>🔁 {{ repeatLabel() }}</span>
            @if (!dueToday()) {
              <span>Not due today</span>
            }
            @if (streakCount() > 0) {
              <span class="text-orange-300">🔥 {{ streakCount() }}</span>
            }
          }
        </div>
      </div>
      <span class="text-xs font-semibold text-[var(--ql-xp)] whitespace-nowrap">+{{ xp() }} XP</span>
      <button mat-icon-button [matMenuTriggerFor]="menu" [attr.aria-label]="'Actions for ' + task().title">
        <span class="material-symbols-outlined">more_vert</span>
      </button>
      <mat-menu #menu="matMenu">
        <button mat-menu-item (click)="actions.edit(task())">Edit</button>
        <button mat-menu-item (click)="actions.move(task())">Move to…</button>
        <button mat-menu-item (click)="actions.remove(task())">Delete</button>
      </mat-menu>
    </div>
  `,
})
export class TaskRow {
  readonly task = input.required<Task>();
  readonly today = input.required<IsoDate>();
  readonly showParent = input(false);

  protected readonly actions = inject(TaskActions);
  private readonly store = inject(QuestStore);

  protected readonly done = computed(() => {
    const task = this.task();
    return task.repeat ? !!this.store.completedDates().get(task.id)?.has(this.today()) : !!task.completedAt;
  });
  protected readonly dueToday = computed(() => {
    const repeat = this.task().repeat;
    return !repeat || isDueOn(repeat, this.today());
  });
  protected readonly xp = computed(() => DIFFICULTY_XP[this.task().difficulty]);
  protected readonly overdue = computed(() => isOverdue(this.task(), this.today()));
  protected readonly root = computed(() => {
    const parentId = this.task().parentId;
    return parentId ? rootGoalOf(parentId, this.store.index()) : undefined;
  });
  protected readonly parentTitle = computed(() => {
    const parentId = this.task().parentId;
    return parentId ? this.store.index().goalsById.get(parentId)?.title : undefined;
  });
  protected readonly streakCount = computed(() => {
    const repeat = this.task().repeat;
    if (!repeat) return 0;
    return streak(repeat, this.store.completedDates().get(this.task().id) ?? new Set(), this.today());
  });
  protected readonly repeatLabel = computed(() => {
    const repeat = this.task().repeat;
    switch (repeat?.kind) {
      case 'daily':
        return 'Daily';
      case 'weekdays':
        return repeat.days.map((d) => ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d]).join(' ');
      case 'interval':
        return `Every ${repeat.everyDays} days`;
      default:
        return '';
    }
  });
}
