import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { QuestStore } from '../../data/quest-store';
import { exportFileName, parseImport } from '../../domain/transfer';
import { CelebrationService } from '../../shared/celebration.service';
import { confirm } from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-settings-page',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold mt-0 mb-4">Settings</h1>

    <section class="ql-panel p-4 mb-4">
      <h2 class="text-base font-semibold m-0 mb-1">Your data</h2>
      <p class="text-sm text-zinc-400 mt-0">
        Everything is stored in this browser only.
        @switch (store.persisted()) {
          @case (true) { Storage is persistent. }
          @case (false) { The browser may clear data under storage pressure — export regularly. }
          @default { Persistent storage is not supported here — export regularly. }
        }
      </p>
      <div class="flex flex-wrap gap-2">
        <button mat-flat-button (click)="exportData()">Export JSON</button>
        <button mat-stroked-button (click)="fileInput.click()">Import JSON</button>
        <input #fileInput type="file" accept="application/json,.json" class="hidden" (change)="importFile(fileInput)" />
      </div>
      @if (importError()) {
        <p class="text-[var(--ql-danger)] text-sm mt-3 mb-0" role="alert">{{ importError() }}</p>
      }
    </section>

    <section class="ql-panel p-4 !border-red-900">
      <h2 class="text-base font-semibold m-0 mb-1">Reset</h2>
      <p class="text-sm text-zinc-400 mt-0">Deletes all goals, tasks, rewards and history. Type RESET to confirm.</p>
      <div class="flex flex-wrap items-center gap-2">
        <mat-form-field subscriptSizing="dynamic">
          <mat-label>Type RESET</mat-label>
          <input matInput [(ngModel)]="resetText" />
        </mat-form-field>
        <button mat-flat-button class="!bg-red-700" [disabled]="resetText() !== 'RESET'" (click)="reset()">
          Reset all data
        </button>
      </div>
    </section>
  `,
})
export class SettingsPage {
  protected readonly store = inject(QuestStore);
  private readonly dialog = inject(MatDialog);
  private readonly celebration = inject(CelebrationService);

  protected readonly importError = signal('');
  protected readonly resetText = signal('');

  protected exportData(): void {
    const blob = new Blob([JSON.stringify(this.store.exportFile(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName(new Date());
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  protected async importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importError.set('');
    const result = parseImport(await file.text());
    if (!result.ok) {
      this.importError.set(result.error);
      return;
    }
    const ok = await confirm(this.dialog, {
      title: 'Import this file?',
      message: 'This replaces all current data in this browser.',
      confirmLabel: 'Replace my data',
    });
    if (!ok) return;
    try {
      await this.store.importData(result.data);
      this.celebration.message('Import complete');
    } catch (e) {
      this.celebration.showError(e);
    }
  }

  protected async reset(): Promise<void> {
    try {
      await this.store.resetAll();
      this.resetText.set('');
      this.celebration.message('All data was reset');
    } catch (e) {
      this.celebration.showError(e);
    }
  }
}
