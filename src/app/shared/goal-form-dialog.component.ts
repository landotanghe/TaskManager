import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NewGoal } from '../data/quest-store';
import { defaultTargetDate, todayIso } from '../domain/dates';
import { Goal, GoalLevel } from '../domain/model';

export interface GoalFormData {
  goal?: Goal;
  level: GoalLevel;
  parentId: string | null;
}

export const GOAL_COLORS = ['#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#f87171', '#f472b6', '#2dd4bf', '#fb923c'];

export const LEVEL_LABEL: Record<GoalLevel, string> = {
  long: 'Long-term goal',
  mid: 'Mid-term goal',
  short: 'Short-term goal',
};

@Component({
  selector: 'app-goal-form-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.goal ? 'Edit' : 'New' }} {{ levelLabel.toLowerCase() }}</h2>
    <form (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="flex flex-col gap-1 pt-2 min-w-[min(28rem,80vw)]">
        <mat-form-field>
          <mat-label>Title</mat-label>
          <input matInput name="title" [(ngModel)]="title" required cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Target date</mat-label>
          <input matInput type="date" name="targetDate" [(ngModel)]="targetDate" />
        </mat-form-field>
        @if (isLong) {
          <div class="flex items-center gap-3 mb-4">
            <mat-form-field class="w-24" subscriptSizing="dynamic">
              <mat-label>Icon</mat-label>
              <input matInput name="icon" maxlength="4" [(ngModel)]="icon" />
            </mat-form-field>
            <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
              @for (c of colors; track c) {
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="color() === c"
                  [attr.aria-label]="c"
                  class="w-7 h-7 rounded-full border-2 cursor-pointer"
                  [class.border-white]="color() === c"
                  [class.border-transparent]="color() !== c"
                  [style.background]="c"
                  (click)="color.set(c)"
                ></button>
              }
            </div>
          </div>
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
export class GoalFormDialog {
  protected readonly data = inject<GoalFormData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<GoalFormDialog, NewGoal>>(MatDialogRef);

  protected readonly colors = GOAL_COLORS;
  protected readonly isLong = this.data.level === 'long';
  protected readonly levelLabel = LEVEL_LABEL[this.data.level];

  private readonly goal = this.data.goal;
  protected readonly title = signal(this.goal?.title ?? '');
  protected readonly notes = signal(this.goal?.notes ?? '');
  protected readonly targetDate = signal(
    this.goal ? (this.goal.targetDate ?? '') : defaultTargetDate(this.data.level, todayIso()),
  );
  protected readonly color = signal(this.goal?.color ?? GOAL_COLORS[0]);
  protected readonly icon = signal(this.goal?.icon ?? '⭐');
  protected readonly error = signal('');

  protected save(): void {
    if (!this.title().trim()) {
      this.error.set('Give the goal a title');
      return;
    }
    this.ref.close({
      level: this.data.level,
      parentId: this.goal?.parentId ?? this.data.parentId,
      title: this.title().trim(),
      notes: this.notes(),
      targetDate: this.targetDate() || null,
      color: this.isLong ? this.color() : null,
      icon: this.isLong ? this.icon().trim() || null : null,
    });
  }
}
