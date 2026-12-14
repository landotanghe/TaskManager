import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NewReward } from '../../data/quest-store';
import { Reward } from '../../domain/model';
import { validateReward } from '../../domain/shop';

@Component({
  selector: 'app-reward-form-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.reward ? 'Edit reward' : 'New reward' }}</h2>
    <form (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="flex flex-col gap-1 pt-2 min-w-[min(26rem,80vw)]">
          <mat-form-field>
            <mat-label>Reward</mat-label>
            <input matInput name="title" [(ngModel)]="title" placeholder="e.g. Movie night" cdkFocusInitial />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Price in gold</mat-label>
            <input matInput type="number" min="1" step="1" name="price" [(ngModel)]="price" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Cooldown in days (optional)</mat-label>
            <input matInput type="number" min="1" step="1" name="cooldown" [(ngModel)]="cooldown" />
          </mat-form-field>
          <mat-checkbox name="oneTime" [(ngModel)]="oneTime">One-time reward</mat-checkbox>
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
export class RewardFormDialog {
  protected readonly data = inject<{ reward?: Reward }>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<RewardFormDialog, NewReward>>(MatDialogRef);

  protected readonly title = signal(this.data.reward?.title ?? '');
  protected readonly price = signal<number | null>(this.data.reward?.price ?? 50);
  protected readonly cooldown = signal<number | null>(this.data.reward?.cooldownDays ?? null);
  protected readonly oneTime = signal(this.data.reward?.oneTime ?? false);
  protected readonly error = signal('');

  protected save(): void {
    const cooldown = this.cooldown();
    const value: NewReward = {
      title: this.title().trim(),
      price: Number(this.price()),
      cooldownDays: cooldown === null ? null : Number(cooldown),
      oneTime: this.oneTime(),
    };
    const error = validateReward(value);
    if (error) {
      this.error.set(error);
      return;
    }
    this.ref.close(value);
  }
}
