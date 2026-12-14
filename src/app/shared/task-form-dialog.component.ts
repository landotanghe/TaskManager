import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { NewTask } from '../data/quest-store';
import { todayIso } from '../domain/dates';
import { DIFFICULTIES, Difficulty, DIFFICULTY_XP, RepeatRule, Task } from '../domain/model';
import { validateRepeatRule } from '../domain/recurrence';

export interface TaskFormData {
  task?: Task;
  parentId?: string | null;
}

type RepeatKind = 'none' | RepeatRule['kind'];

const WEEKDAYS = [
  { value: 1, label: 'Mo' },
  { value: 2, label: 'Tu' },
  { value: 3, label: 'We' },
  { value: 4, label: 'Th' },
  { value: 5, label: 'Fr' },
  { value: 6, label: 'Sa' },
  { value: 0, label: 'Su' },
];

@Component({
  selector: 'app-task-form-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.task ? 'Edit task' : 'New task' }}</h2>
    <form (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="flex flex-col gap-1 pt-2 min-w-[min(28rem,80vw)]">
        <mat-form-field>
          <mat-label>Title</mat-label>
          <input matInput name="title" [(ngModel)]="title" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Difficulty</mat-label>
          <mat-select name="difficulty" [(ngModel)]="difficulty" [disabled]="locked">
            @for (d of difficulties; track d) {
              <mat-option [value]="d">{{ label(d) }} · {{ xp[d] }} XP</mat-option>
            }
          </mat-select>
          @if (locked) {
            <mat-hint>Un-complete the task to change its difficulty</mat-hint>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Repeat</mat-label>
          <mat-select name="repeatKind" [(ngModel)]="repeatKind" [disabled]="locked">
            <mat-option value="none">Does not repeat</mat-option>
            <mat-option value="daily">Every day</mat-option>
            <mat-option value="weekdays">On chosen weekdays</mat-option>
            <mat-option value="interval">Every N days</mat-option>
          </mat-select>
        </mat-form-field>
        @switch (repeatKind()) {
          @case ('weekdays') {
            <mat-button-toggle-group
              name="days"
              multiple
              class="mb-4 self-start"
              [ngModel]="days()"
              (ngModelChange)="days.set($event)"
              aria-label="Weekdays"
            >
              @for (w of weekdays; track w.value) {
                <mat-button-toggle [value]="w.value">{{ w.label }}</mat-button-toggle>
              }
            </mat-button-toggle-group>
          }
          @case ('interval') {
            <mat-form-field>
              <mat-label>Every how many days?</mat-label>
              <input matInput type="number" min="2" step="1" name="everyDays" [(ngModel)]="everyDays" />
            </mat-form-field>
          }
          @case ('none') {
            <mat-form-field>
              <mat-label>Due date</mat-label>
              <input matInput type="date" name="dueDate" [(ngModel)]="dueDate" />
            </mat-form-field>
          }
        }
        <mat-form-field>
          <mat-label>Notes</mat-label>
          <textarea matInput name="notes" rows="3" [(ngModel)]="notes"></textarea>
        </mat-form-field>
        @if (error()) {
          <p class="text-[var(--ql-danger)] text-sm" role="alert">{{ error() }}</p>
        }
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">Save</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class TaskFormDialog {
  protected readonly data = inject<TaskFormData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<TaskFormDialog, NewTask>>(MatDialogRef);

  protected readonly difficulties = DIFFICULTIES;
  protected readonly xp = DIFFICULTY_XP;
  protected readonly weekdays = WEEKDAYS;
  protected readonly locked = !!this.data.task?.completedAt;

  private readonly task = this.data.task;
  protected readonly title = signal(this.task?.title ?? '');
  protected readonly notes = signal(this.task?.notes ?? '');
  protected readonly difficulty = signal<Difficulty>(this.task?.difficulty ?? 'medium');
  protected readonly dueDate = signal(this.task?.dueDate ?? '');
  protected readonly repeatKind = signal<RepeatKind>(this.task?.repeat?.kind ?? 'none');
  protected readonly days = signal<number[]>(
    this.task?.repeat?.kind === 'weekdays' ? this.task.repeat.days : [1, 3, 5],
  );
  protected readonly everyDays = signal(this.task?.repeat?.kind === 'interval' ? this.task.repeat.everyDays : 2);
  protected readonly error = signal('');

  private readonly startDate = this.task?.repeat?.startDate ?? todayIso();

  protected readonly repeat = computed<RepeatRule | null>(() => {
    switch (this.repeatKind()) {
      case 'none':
        return null;
      case 'daily':
        return { kind: 'daily', startDate: this.startDate };
      case 'weekdays':
        return { kind: 'weekdays', days: [...this.days()].sort((a, b) => a - b), startDate: this.startDate };
      case 'interval':
        return { kind: 'interval', everyDays: Number(this.everyDays()), startDate: this.startDate };
    }
  });

  protected label(d: Difficulty): string {
    return d[0].toUpperCase() + d.slice(1);
  }

  protected save(): void {
    if (!this.title().trim()) {
      this.error.set('Give the task a title');
      return;
    }
    const repeat = this.repeat();
    const repeatError = repeat ? validateRepeatRule(repeat) : null;
    if (repeatError) {
      this.error.set(repeatError);
      return;
    }
    this.ref.close({
      parentId: this.task?.parentId ?? this.data.parentId ?? null,
      title: this.title().trim(),
      notes: this.notes(),
      difficulty: this.difficulty(),
      dueDate: repeat ? null : this.dueDate() || null,
      repeat,
    });
  }
}
