import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { firstValueFrom } from 'rxjs';
import { NewReward, QuestStore } from '../../data/quest-store';
import { Reward } from '../../domain/model';
import { purchaseBlock, PurchaseBlock } from '../../domain/shop';
import { CelebrationService } from '../../shared/celebration.service';
import { confirm } from '../../shared/confirm-dialog.component';
import { RewardFormDialog } from './reward-form-dialog.component';

interface RewardCard {
  reward: Reward;
  block: PurchaseBlock | null;
}

@Component({
  selector: 'app-shop-page',
  imports: [MatButtonModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between mb-4">
      <h1 class="text-2xl font-semibold m-0">Shop</h1>
      <button mat-flat-button (click)="create()">
        <span class="material-symbols-outlined align-middle">add</span> New reward
      </button>
    </div>

    @if (cards().length > 0) {
      <div class="grid gap-3 sm:grid-cols-2 mb-6">
        @for (card of cards(); track card.reward.id) {
          <div class="ql-panel p-4 flex flex-col gap-2">
            <div class="flex items-start gap-2">
              <div class="flex-1 font-medium">{{ card.reward.title }}</div>
              <button mat-icon-button [matMenuTriggerFor]="menu" [attr.aria-label]="'Actions for ' + card.reward.title">
                <span class="material-symbols-outlined">more_vert</span>
              </button>
              <mat-menu #menu="matMenu">
                <button mat-menu-item (click)="edit(card.reward)">Edit</button>
                <button mat-menu-item (click)="archive(card.reward)">Archive</button>
              </mat-menu>
            </div>
            <div class="flex flex-wrap gap-2 text-xs text-zinc-400">
              @if (card.reward.oneTime) {
                <span class="px-2 py-0.5 rounded-full bg-white/5">one-time</span>
              }
              @if (card.reward.cooldownDays) {
                <span class="px-2 py-0.5 rounded-full bg-white/5">every {{ card.reward.cooldownDays }} days</span>
              }
            </div>
            <button mat-flat-button [disabled]="card.block !== null" (click)="buy(card.reward)">
              @if (card.block; as block) {
                {{ blockLabel(block) }}
              } @else {
                Buy for 🪙 {{ card.reward.price }}
              }
            </button>
          </div>
        }
      </div>
    } @else {
      <div class="ql-panel p-8 text-center text-zinc-400 mb-6">Add a reward to spend your gold on.</div>
    }

    @if (history().length > 0) {
      <section class="ql-panel p-3">
        <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-2">Purchase history</h2>
        @for (item of history(); track item.id) {
          <div class="flex justify-between py-1 text-sm">
            <span>{{ item.title }}</span>
            <span class="text-zinc-500">{{ item.date }}</span>
          </div>
        }
      </section>
    }
  `,
})
export class ShopPage {
  private readonly store = inject(QuestStore);
  private readonly dialog = inject(MatDialog);
  private readonly celebration = inject(CelebrationService);

  protected readonly cards = computed<RewardCard[]>(() => {
    const purchases = this.store.purchases();
    const gold = this.store.totals().gold;
    const now = new Date();
    return this.store
      .rewards()
      .filter((r) => !r.archived)
      .map((reward) => ({ reward, block: purchaseBlock(reward, purchases, gold, now) }));
  });

  protected readonly history = computed(() => {
    const titles = new Map(this.store.rewards().map((r) => [r.id, r.title]));
    return [...this.store.purchases()]
      .reverse()
      .map((p) => ({ id: p.id, title: titles.get(p.rewardId) ?? 'Removed reward', date: new Date(p.at).toLocaleDateString() }));
  });

  protected blockLabel(block: PurchaseBlock): string {
    switch (block.reason) {
      case 'claimed':
        return 'Claimed';
      case 'cooldown':
        return `Available ${new Date(block.availableAt).toLocaleDateString()}`;
      case 'gold':
        return `Need ${block.missing} more gold`;
    }
  }

  protected async create(): Promise<void> {
    const input = await this.openForm();
    if (input) await this.run(() => this.store.addReward(input));
  }

  protected async edit(reward: Reward): Promise<void> {
    const input = await this.openForm(reward);
    if (input) await this.run(() => this.store.updateReward(reward.id, input));
  }

  protected async archive(reward: Reward): Promise<void> {
    await this.run(() => this.store.updateReward(reward.id, { archived: true }));
  }

  protected async buy(reward: Reward): Promise<void> {
    const ok = await confirm(this.dialog, {
      title: `Buy “${reward.title}”?`,
      message: `This costs ${reward.price} gold.`,
      confirmLabel: 'Buy',
    });
    if (!ok) return;
    if (await this.run(() => this.store.purchase(reward.id))) this.celebration.message(`Enjoy: ${reward.title}`);
  }

  private openForm(reward?: Reward): Promise<NewReward | undefined> {
    return firstValueFrom(this.dialog.open(RewardFormDialog, { data: { reward } }).afterClosed());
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
