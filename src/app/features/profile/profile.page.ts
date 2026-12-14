import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { QuestStore } from '../../data/quest-store';
import { completionsPerWeek } from '../../domain/ledger';
import { LedgerEntry } from '../../domain/model';

const REASON_LABEL: Record<LedgerEntry['reason'], string> = {
  task: 'Task',
  goal: 'Quest',
  purchase: 'Purchase',
  reversal: 'Undo',
};

@Component({
  selector: 'app-profile-page',
  imports: [MatProgressBarModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-2xl font-semibold mt-0 mb-4">Profile</h1>

    <section class="ql-panel p-5 mb-4">
      <div class="flex items-center gap-4 mb-4">
        <span class="grid place-items-center w-16 h-16 rounded-full bg-violet-700 text-2xl font-black text-white ring-4 ring-violet-400/40">
          {{ level().level }}
        </span>
        <div class="flex-1">
          <div class="text-lg font-semibold">Level {{ level().level }}</div>
          <div class="text-sm text-zinc-400">{{ level().xpForNext - level().xpIntoLevel }} XP to level {{ level().level + 1 }}</div>
        </div>
      </div>
      <mat-progress-bar mode="determinate" [value]="(100 * level().xpIntoLevel) / level().xpForNext" />
      <div class="grid grid-cols-2 gap-3 mt-4 text-center">
        <div class="rounded-lg bg-white/5 p-3">
          <div class="text-xs text-zinc-400">Total XP</div>
          <div class="text-xl font-bold text-[var(--ql-xp)]">{{ totals().xp }}</div>
        </div>
        <div class="rounded-lg bg-white/5 p-3">
          <div class="text-xs text-zinc-400">Gold</div>
          <div class="text-xl font-bold text-[var(--ql-gold)]">🪙 {{ totals().gold }}</div>
        </div>
      </div>
    </section>

    <section class="ql-panel p-4 mb-4">
      <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-3">Tasks completed per week</h2>
      <div class="flex items-end gap-1 h-32" role="img" [attr.aria-label]="chartLabel()">
        @for (week of weeks(); track week.weekStart) {
          <div class="flex-1 flex flex-col items-center justify-end h-full gap-1" [title]="week.weekStart + ': ' + week.count">
            <span class="text-[10px] text-zinc-400">{{ week.count || '' }}</span>
            <div class="w-full rounded-t bg-violet-500" [style.height.%]="(100 * week.count) / maxCount()"></div>
          </div>
        }
      </div>
      <div class="flex gap-1 mt-1">
        @for (week of weeks(); track week.weekStart) {
          <span class="flex-1 text-center text-[10px] text-zinc-500">{{ week.weekStart.slice(5) }}</span>
        }
      </div>
    </section>

    <section class="ql-panel p-4">
      <h2 class="text-sm uppercase tracking-wider text-zinc-400 m-0 mb-2">History</h2>
      @if (rows().length === 0) {
        <p class="text-zinc-500 m-0">Nothing yet — complete a task to earn your first XP.</p>
      } @else {
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-left text-zinc-500">
              <tr><th class="py-1 pr-2">When</th><th class="pr-2">What</th><th class="pr-2"></th><th class="text-right pr-2">XP</th><th class="text-right">Gold</th></tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr class="border-t border-[var(--ql-border)]">
                  <td class="py-1 pr-2 whitespace-nowrap text-zinc-400">{{ row.when }}</td>
                  <td class="pr-2">{{ row.reason }}</td>
                  <td class="pr-2 truncate max-w-[12rem]">{{ row.title }}</td>
                  <td class="text-right pr-2" [class.text-zinc-500]="row.xp === 0">{{ signed(row.xp) }}</td>
                  <td class="text-right">{{ signed(row.gold) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class ProfilePage {
  private readonly store = inject(QuestStore);
  protected readonly level = this.store.level;
  protected readonly totals = this.store.totals;

  protected readonly weeks = computed(() => completionsPerWeek(this.store.ledger(), this.store.today(), 12));
  protected readonly maxCount = computed(() => Math.max(1, ...this.weeks().map((w) => w.count)));
  protected readonly chartLabel = computed(
    () => `Tasks completed per week: ${this.weeks().map((w) => `${w.weekStart} ${w.count}`).join(', ')}`,
  );

  protected readonly rows = computed(() => {
    const ledger = this.store.ledger();
    const titles = this.titlesByRef();
    const byId = new Map(ledger.map((e) => [e.id, e]));
    return [...ledger].reverse().map((e) => {
      const refId = e.reason === 'reversal' ? (byId.get(e.refId)?.refId ?? '') : e.refId;
      return {
        id: e.id,
        when: new Date(e.at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }),
        reason: REASON_LABEL[e.reason],
        title: titles.get(refId) ?? '',
        xp: e.xp,
        gold: e.gold,
      };
    });
  });

  private readonly titlesByRef = computed(() => {
    const map = new Map<string, string>();
    for (const g of this.store.goals()) map.set(g.id, g.title);
    const tasks = new Map(this.store.tasks().map((t) => [t.id, t.title]));
    for (const [id, title] of tasks) map.set(id, title);
    for (const c of this.store.completions()) map.set(c.id, tasks.get(c.taskId) ?? '');
    const rewards = new Map(this.store.rewards().map((r) => [r.id, r.title]));
    for (const p of this.store.purchases()) map.set(p.id, rewards.get(p.rewardId) ?? '');
    return map;
  });

  protected signed(n: number): string {
    return n > 0 ? `+${n}` : String(n);
  }
}
