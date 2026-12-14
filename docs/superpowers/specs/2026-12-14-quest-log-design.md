# Quest Log — Design Spec

A gamified personal task manager. Long-term goals break down into mid-term goals, short-term goals and tasks; completing work earns XP (levels) and gold (spent on self-defined real-life rewards). Static site, no backend, hosted on GitHub Pages.

## 1. Platform

| Concern | Decision |
|---|---|
| Framework | Angular (latest CLI), standalone components, signals |
| UI | Angular Material components + Tailwind for layout; custom dark "game HUD" theme |
| Storage | IndexedDB via Dexie.js; all data local to the browser |
| Hosting | GitHub Pages, public repo `quest-log`, deployed by GitHub Actions on push to `main` |
| Routing | Hash routing (`withHashLocation()`), `base-href /quest-log/` |
| Offline | PWA via `@angular/pwa`, installable, works offline |
| Language | English only, no i18n |
| Users | Single user, no accounts, no sync |
| Celebrations | `canvas-confetti`; no sound |

## 2. Domain model

All dates the user picks are local calendar dates stored as `YYYY-MM-DD` strings. Timestamps are ISO-8601 strings. IDs are `crypto.randomUUID()`.

### 2.1 Goals

```
Goal {
  id, level: 'long' | 'mid' | 'short',
  parentId: string | null,
  title, notes,
  targetDate: YYYY-MM-DD | null,
  color: string | null, icon: string | null,   // only set on long goals
  completedAt: ISO | null, createdAt: ISO
}
```

- A long goal has `parentId = null`. A mid goal's parent is a long goal; a short goal's parent is a mid goal.
- A mid or short goal may be **unlinked** (`parentId = null`). This happens only when its parent is deleted (§2.6). Unlinked goals are listed in an "Unlinked" section of the Quest Map until moved.
- Default horizons, used to pre-fill `targetDate` on creation (editable, clearable): long = today + 1 year, mid = today + 3 months, short = today + 3 weeks.
- Color and emoji icon are chosen on long goals; every descendant (goals and tasks) inherits the long goal's color and icon for display.

### 2.2 Tasks

```
Task {
  id, parentId: string | null,                 // a short goal, or null = inbox
  title, notes,
  difficulty: 'trivial' | 'easy' | 'medium' | 'hard' | 'epic',   // default 'medium'
  dueDate: YYYY-MM-DD | null,
  repeat: RepeatRule | null,
  completedAt: ISO | null,                     // non-recurring tasks only
  createdAt: ISO
}

RepeatRule =
  | { kind: 'daily', startDate }
  | { kind: 'weekdays', days: number[] /* 0=Sun..6=Sat, non-empty */, startDate }
  | { kind: 'interval', everyDays: number /* >= 2 */, startDate }

Completion { id, taskId, date: YYYY-MM-DD, at: ISO }   // one per completed occurrence of a recurring task
```

| Difficulty | XP |
|---|---|
| Trivial | 5 |
| Easy | 10 |
| Medium | 25 |
| Hard | 50 |
| Epic | 100 |

- Tasks may only be children of short goals (or the inbox).
- A recurring task is never "completed" as a whole; each occurrence is completed via a `Completion`. A recurring task has no `dueDate`.
- Difficulty cannot be edited while a non-recurring task is completed. For a recurring task, editing difficulty affects only future completions.

### 2.3 Recurrence and streaks

- An occurrence is **due** on date `d` when `d >= startDate` and: daily → always; weekdays → `d`'s weekday is in `days`; interval → `(d − startDate)` in days is divisible by `everyDays`.
- **Current occurrence** = the latest due date `<= today`; none if `startDate > today`.
- **Streak** = number of consecutive due occurrences, counting back from the current occurrence, that have a Completion. If the current occurrence is not yet completed, counting starts from the previous due occurrence instead (the streak is not broken until the day has passed). Streaks give no XP multiplier.

### 2.4 XP, gold and levels

- Every XP/gold change is an append-only **ledger entry**:
  `LedgerEntry { id, at: ISO, xp, gold, reason: 'task' | 'goal' | 'purchase' | 'reversal', refId }`.
  `refId` is the task, completion, goal or purchase id; for `reversal` it is the id of the entry being reversed.
- Totals (XP, gold) are always the sums over the ledger; nothing else stores a total.
- Completing a task occurrence: `xp = DIFFICULTY_XP[difficulty]`, `gold = floor(xp / 5)`.
- Completing a goal: bonus `xp` = short 100 / mid 500 / long 2000, `gold = floor(xp / 5)`.
- Un-completing a task or goal appends a `reversal` entry negating the original entry. Gold may go negative.
- Levels start at 1. Going from level `n` to `n + 1` costs `round(100 × n^1.5)` XP (100, 283, 520, 800, …). Level is derived from total XP.

### 2.5 Progress and completion

- A goal's **progress** is weighted by difficulty XP over every task in its subtree:
  - Non-recurring task: weight = its XP; done if `completedAt` is set.
  - Recurring task: weight = its XP; done if its current occurrence has a Completion; excluded if it has no current occurrence.
  - A **completed** descendant goal counts its whole subtree as done.
  - Progress = done weight / total weight. A goal with zero total weight has no progress value ("No objectives yet").
- Goals are completed **manually**. When a goal is not completed, has at least one child, all child goals are completed, and all non-recurring child tasks are completed, the app shows "All objectives done — complete this quest?".
- Completing a goal that still has incomplete children is allowed after a confirmation.
- **Overdue** = not completed and `targetDate` / `dueDate` is before today. Overdue is a visual flag only; there are no penalties.

### 2.6 Editing the tree

- **Move to…**: any goal or task can be moved to a parent of the correct level (mid → long, short → mid, task → short goal or inbox). Progress recalculates.
- **Delete goal**: the confirmation dialog lists the children and offers a replacement parent (another goal of the same level as the one being deleted). Children are moved to the replacement; with no replacement chosen, child goals become unlinked and child tasks go to the inbox. Ledger entries are never touched by deletion.
- **Delete task**: removes the task and its Completions; ledger entries stay.

### 2.7 Rewards shop

```
Reward { id, title, price: number /* > 0 */, cooldownDays: number | null, oneTime: boolean, archived: boolean }
Purchase { id, rewardId, at: ISO }
```

- A purchase is refused when: the reward is one-time and already purchased; a cooldown is set and the last purchase was less than `cooldownDays` ago; or current gold < price.
- A purchase appends a ledger entry with `gold = −price`, `xp = 0`.
- Rewards are archived, not deleted, so purchase history stays readable.

### 2.8 Archive

- Completed tasks are hidden on goal views behind a "Show completed" toggle.
- Completed goals leave the active Quest Map tree and appear in the **Hall of Fame**, grouped by level, newest first. Un-completing a goal returns it to the tree.

## 3. Screens

| Route | Screen | Contents |
|---|---|---|
| `#/today` (default) | Today | Overdue tasks, tasks due today, recurring tasks due today (with streak), inbox tasks; quick-add task |
| `#/quests` | Quest Map | Expandable tree Long → Mid → Short → Tasks with progress bars and overdue flags; Unlinked section; Hall of Fame |
| `#/quests/:id` | Goal Detail | Goal fields, progress, children, notes, complete/un-complete, move, delete |
| `#/shop` | Shop | Rewards with price and availability; create/edit/archive rewards; purchase history |
| `#/profile` | Profile / Stats | Level, XP bar, total XP, gold, completions per week (last 12 weeks), full ledger |
| `#/settings` | Settings | Export JSON, import JSON, reset all data |

A HUD header on every screen shows level, XP progress to next level and gold.

**Feedback:** task completion → floating "+N XP" pop-up; goal completion → confetti; level-up → confetti + modal "Level N!".

## 4. Export / import

- Export file: `{ schemaVersion: 1, exportedAt, goals, tasks, completions, ledger, rewards, purchases }`.
- Import validates the file, migrates older `schemaVersion`s forward, refuses newer versions, and after a confirmation replaces all data in one transaction.

## 5. Testing

- Domain logic (recurrence, streaks, leveling, ledger, progress, tree operations, shop rules, export/import) is pure TypeScript, unit-tested test-first.
- The data store is tested against an in-memory IndexedDB.
- Components stay thin; no component or end-to-end tests in v1.

## 6. Out of scope for v1

Achievements/badges, drag-and-drop, multi-device sync, notifications, sound, RPG stats, i18n, penalties.
