import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { NewGoal, QuestStore } from '../data/quest-store';
import { Goal, GoalLevel } from '../domain/model';
import { canSuggestCompletion } from '../domain/tree';
import { CelebrationService } from './celebration.service';
import { confirm } from './confirm-dialog.component';
import { DeleteGoalDialog, DeleteGoalResult } from './delete-goal-dialog.component';
import { GoalFormData, GoalFormDialog } from './goal-form-dialog.component';
import { MoveData, MoveDialog } from './move-dialog.component';

@Injectable({ providedIn: 'root' })
export class GoalActions {
  private readonly store = inject(QuestStore);
  private readonly dialog = inject(MatDialog);
  private readonly celebration = inject(CelebrationService);

  async create(level: GoalLevel, parentId: string | null): Promise<void> {
    const input = await this.openForm({ level, parentId });
    if (input) await this.run(() => this.store.addGoal(input));
  }

  async edit(goal: Goal): Promise<void> {
    const input = await this.openForm({ goal, level: goal.level, parentId: goal.parentId });
    if (!input) return;
    const { title, notes, targetDate, color, icon } = input;
    await this.run(() => this.store.updateGoal(goal.id, { title, notes, targetDate, color, icon }));
  }

  async complete(goal: Goal): Promise<void> {
    if (!canSuggestCompletion(goal.id, this.store.index())) {
      const ok = await confirm(this.dialog, {
        title: 'Complete this quest?',
        message: 'Not everything under it is done yet. Complete it anyway?',
        confirmLabel: 'Complete',
      });
      if (!ok) return;
    }
    await this.run(async () => this.celebration.questCompleted(await this.store.completeGoal(goal.id)));
  }

  async uncomplete(goal: Goal): Promise<void> {
    const ok = await confirm(this.dialog, {
      title: 'Re-open this quest?',
      message: 'Its bonus XP and gold are taken back.',
      confirmLabel: 'Re-open',
    });
    if (ok) await this.run(() => this.store.uncompleteGoal(goal.id));
  }

  async move(goal: Goal): Promise<void> {
    const data: MoveData = { kind: goal.level, currentParentId: goal.parentId };
    const target = await firstValueFrom(this.dialog.open(MoveDialog, { data }).afterClosed());
    if (target === undefined) return;
    await this.run(() => this.store.moveGoal(goal.id, target as string | null));
  }

  async remove(goal: Goal): Promise<boolean> {
    const result: DeleteGoalResult | undefined = await firstValueFrom(
      this.dialog.open(DeleteGoalDialog, { data: { goal } }).afterClosed(),
    );
    if (!result) return false;
    return this.run(() => this.store.deleteGoal(goal.id, result.replacementId));
  }

  private openForm(data: GoalFormData): Promise<NewGoal | undefined> {
    return firstValueFrom(this.dialog.open(GoalFormDialog, { data }).afterClosed());
  }

  private async run(action: () => Promise<unknown>): Promise<boolean> {
    try {
      await action();
      return true;
    } catch (e) {
      this.celebration.showError(e);
      return false;
    }
  }
}
