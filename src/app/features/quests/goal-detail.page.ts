import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-goal-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 class="text-2xl font-semibold">Quest</h1>`,
})
export class GoalDetailPage {}
