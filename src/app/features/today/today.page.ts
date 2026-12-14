import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { QuestStore } from '../../data/quest-store';
import { toIsoDate } from '../../domain/dates';
import { Task } from '../../domain/model';
import { isDueOn } from '../../domain/recurrence';
import { CelebrationService } from '../../shared/celebration.service';
import { TaskActions } from '../../shared/task-actions.service';
import { TaskRow } from '../../shared/task-row.component';

interface Section {
  title: string;
  tasks: Task[];
}

@Component({
  selector: 'app-today-page',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, RouterLink, TaskRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between mb-4">
      <h1 class="text-2xl font-semibold m-0">Today</h1>
      <button mat-flat-button (click)="actions.create(null)">
        <span class="material-symbols-outlined align-middle">add</span> New task
      </button>
    </div>

    <form class="mb-4" (ngSubmit)="quickAdd()">
      <mat-form-field class="w-full" subscriptSizing="dynamic">
        <mat-label>Quick add to inbox</mat-label>
        <input matInput name="quick" [(ngModel)]="quickTitle" placeholder="What needs doing?" />
      </mat-form-field>
    </form>

    @for (section of sections(); track section.title) {
      <section class="ql-panel p-3 mb-4">
        <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-2">
          {{ section.title }} · {{ section.tasks.length }}
        </h2>
        @for (task of section.tasks; track task.id) {
          <app-task-row [task]="task" [today]="today()" [showParent]="true" />
        }
      </section>
    } @empty {
      <div class="ql-panel p-8 text-center text-zinc-400">
        Nothing due. Add a quest or plan one on the <a routerLink="/quests" class="text-violet-300">Quest Map</a>.
      </div>
    }
  `,
})
export class TodayPage {
  private readonly store = inject(QuestStore);
  private readonly celebration = inject(CelebrationService);
  protected readonly actions = inject(TaskActions);

  protected readonly today = this.store.today;
  protected readonly quickTitle = signal('');

  protected readonly sections = computed<Section[]>(() => {
    const today = this.today();
    const tasks = this.store.tasks();
    const oneOff = tasks.filter(
      (t) => !t.repeat && (!t.completedAt || toIsoDate(new Date(t.completedAt)) === today),
    );
    const overdue = oneOff.filter((t) => t.dueDate !== null && t.dueDate < today);
    const dueToday = oneOff.filter((t) => t.dueDate === today);
    const daily = tasks.filter((t) => t.repeat && isDueOn(t.repeat, today));
    const listed = new Set([...overdue, ...dueToday].map((t) => t.id));
    const inbox = oneOff.filter((t) => t.parentId === null && !listed.has(t.id));
    return [
      { title: 'Overdue', tasks: overdue },
      { title: 'Due today', tasks: dueToday },
      { title: 'Daily quests', tasks: daily },
      { title: 'Inbox', tasks: inbox },
    ].filter((s) => s.tasks.length > 0);
  });

  protected async quickAdd(): Promise<void> {
    const title = this.quickTitle().trim();
    if (!title) return;
    try {
      await this.store.addTask({ parentId: null, title, notes: '', difficulty: 'medium', dueDate: null, repeat: null });
      this.quickTitle.set('');
    } catch (e) {
      this.celebration.showError(e);
    }
  }
}
