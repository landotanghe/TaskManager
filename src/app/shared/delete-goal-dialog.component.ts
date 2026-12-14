import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { QuestStore } from '../data/quest-store';
import { Goal } from '../domain/model';

export interface DeleteGoalResult {
  replacementId: string | null;
}

@Component({
  selector: 'app-delete-goal-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Delete “{{ data.goal.title }}”?</h2>
    <mat-dialog-content class="min-w-[min(26rem,80vw)]">
      @if (childGoals() + childTasks() === 0) {
        <p>It has nothing underneath it. Earned XP stays.</p>
      } @else {
        <p class="mb-3">
          It has {{ childGoals() }} sub-goal(s) and {{ childTasks() }} task(s). Earned XP stays.
        </p>
        <mat-form-field class="w-full">
          <mat-label>Move them to</mat-label>
          <mat-select [(ngModel)]="replacementId">
            <mat-option [value]="NONE">{{ fallbackLabel }}</mat-option>
            @for (g of replacements(); track g.id) {
              <mat-option [value]="g.id">{{ g.title }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button class="!bg-red-700" [mat-dialog-close]="result()">
        Delete
      </button>
    </mat-dialog-actions>
  `,
})
export class DeleteGoalDialog {
  protected readonly data = inject<{ goal: Goal }>(MAT_DIALOG_DATA);
  private readonly store = inject(QuestStore);

  protected readonly NONE = '';
  protected readonly replacementId = signal(this.NONE);
  protected readonly result = computed<DeleteGoalResult>(() => ({ replacementId: this.replacementId() || null }));
  protected readonly fallbackLabel =
    this.data.goal.level === 'short' ? 'Inbox (tasks)' : 'Nowhere — keep them as unlinked goals';
  protected readonly childGoals = computed(() => this.store.index().childGoals.get(this.data.goal.id)?.length ?? 0);
  protected readonly childTasks = computed(() => this.store.index().childTasks.get(this.data.goal.id)?.length ?? 0);
  protected readonly replacements = computed(() =>
    this.store
      .goals()
      .filter((g) => g.level === this.data.goal.level && g.id !== this.data.goal.id && !g.completedAt),
  );
}
