import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { QuestStore } from '../data/quest-store';
import { GoalLevel } from '../domain/model';
import { canMoveTo, rootGoalOf } from '../domain/tree';

export interface MoveData {
  kind: GoalLevel | 'task';
  currentParentId: string | null;
}

@Component({
  selector: 'app-move-dialog',
  imports: [MatDialogModule, MatButtonModule, MatListModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Move to…</h2>
    <mat-dialog-content class="min-w-[min(24rem,80vw)]">
      @if (data.kind === 'task') {
        <button mat-button class="w-full !justify-start" [disabled]="data.currentParentId === null" [mat-dialog-close]="null">
          📥 Inbox
        </button>
      }
      @for (option of options(); track option.id) {
        <button
          mat-button
          class="w-full !justify-start"
          [disabled]="option.id === data.currentParentId"
          [mat-dialog-close]="option.id"
        >
          {{ option.icon }} {{ option.title }}
        </button>
      } @empty {
        @if (data.kind !== 'task') {
          <p class="text-zinc-400">No goal of the right level exists yet.</p>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="undefined">Cancel</button>
    </mat-dialog-actions>
  `,
})
export class MoveDialog {
  protected readonly data = inject<MoveData>(MAT_DIALOG_DATA);
  private readonly store = inject(QuestStore);

  protected readonly options = computed(() => {
    const index = this.store.index();
    return this.store
      .goals()
      .filter((g) => !g.completedAt && canMoveTo(this.data.kind, g))
      .map((g) => ({ id: g.id, title: g.title, icon: rootGoalOf(g.id, index)?.icon ?? '•' }));
  });
}
