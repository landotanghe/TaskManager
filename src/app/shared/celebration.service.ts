import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import confetti from 'canvas-confetti';
import { QuestError, XpGain } from '../data/quest-store';
import { LevelUpDialog } from './level-up-dialog.component';

@Injectable({ providedIn: 'root' })
export class CelebrationService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  xpGained(gain: XpGain | null): void {
    if (!gain) return;
    this.snackBar.open(`+${gain.xp} XP · +${gain.gold} gold`, undefined, { duration: 2000 });
    this.levelUp(gain);
  }

  questCompleted(gain: XpGain | null): void {
    if (!gain) return;
    this.burst(120);
    this.snackBar.open(`Quest complete! +${gain.xp} XP · +${gain.gold} gold`, undefined, { duration: 3000 });
    this.levelUp(gain);
  }

  message(text: string): void {
    this.snackBar.open(text, undefined, { duration: 2500 });
  }

  showError(error: unknown): void {
    const text = error instanceof QuestError ? error.message : 'Something went wrong';
    if (!(error instanceof QuestError)) console.error(error);
    this.snackBar.open(text, 'OK', { duration: 4000 });
  }

  private levelUp(gain: XpGain): void {
    if (gain.levelAfter <= gain.levelBefore) return;
    this.burst(200);
    this.dialog.open(LevelUpDialog, { data: { level: gain.levelAfter } });
  }

  private burst(particleCount: number): void {
    void confetti({ particleCount, spread: 90, origin: { y: 0.6 }, disableForReducedMotion: true });
  }
}
