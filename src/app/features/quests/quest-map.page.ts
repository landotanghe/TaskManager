import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-quest-map-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 class="text-2xl font-semibold">Quest Map</h1>`,
})
export class QuestMapPage {}
