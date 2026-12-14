import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { NewTask, QuestStore } from '../data/quest-store';
import { Task } from '../domain/model';
import { CelebrationService } from './celebration.service';
import { confirm } from './confirm-dialog.component';
import { MoveDialog, MoveData } from './move-dialog.component';
import { TaskFormData, TaskFormDialog } from './task-form-dialog.component';

@Injectable({ providedIn: 'root' })
export class TaskActions {
  private readonly store = inject(QuestStore);
  private readonly dialog = inject(MatDialog);
  private readonly celebration = inject(CelebrationService);

  isDoneToday(task: Task): boolean {
    const today = this.store.today();
    return task.repeat ? !!this.store.completedDates().get(task.id)?.has(today) : !!task.completedAt;
  }

  async toggle(task: Task): Promise<void> {
    this.store.refreshToday();
    const today = this.store.today();
    try {
      if (this.isDoneToday(task)) await this.store.uncompleteTask(task.id, today);
      else this.celebration.xpGained(await this.store.completeTask(task.id, today));
    } catch (e) {
      this.celebration.showError(e);
    }
  }

  async create(parentId: string | null): Promise<void> {
    const input = await this.openForm({ parentId });
    if (!input) return;
    await this.run(() => this.store.addTask(input));
  }

  async edit(task: Task): Promise<void> {
    const input = await this.openForm({ task });
    if (!input) return;
    const { title, notes, difficulty, dueDate, repeat } = input;
    await this.run(() => this.store.updateTask(task.id, { title, notes, difficulty, dueDate, repeat }));
  }

  async move(task: Task): Promise<void> {
    const data: MoveData = { kind: 'task', currentParentId: task.parentId };
    const target = await firstValueFrom(this.dialog.open(MoveDialog, { data }).afterClosed());
    if (target === undefined) return;
    await this.run(() => this.store.moveTask(task.id, target as string | null));
  }

  async remove(task: Task): Promise<void> {
    const ok = await confirm(this.dialog, {
      title: `Delete “${task.title}”?`,
      message: 'XP you already earned with it stays.',
      confirmLabel: 'Delete',
    });
    if (ok) await this.run(() => this.store.deleteTask(task.id));
  }

  private openForm(data: TaskFormData): Promise<NewTask | undefined> {
    return firstValueFrom(this.dialog.open(TaskFormDialog, { data }).afterClosed());
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (e) {
      this.celebration.showError(e);
    }
  }
}
