import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-level-up-dialog',
  imports: [MatDialogModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="px-10 pt-8 pb-4 text-center">
      <div class="text-6xl mb-2">🏆</div>
      <div class="text-sm uppercase tracking-widest text-zinc-400">Level up</div>
      <div class="text-5xl font-black text-[var(--ql-gold)]">Level {{ data.level }}!</div>
    </div>
    <mat-dialog-actions align="center">
      <button mat-flat-button mat-dialog-close cdkFocusInitial>Onward</button>
    </mat-dialog-actions>
  `,
})
export class LevelUpDialog {
  protected readonly data = inject<{ level: number }>(MAT_DIALOG_DATA);
}
