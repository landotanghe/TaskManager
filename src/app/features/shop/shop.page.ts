import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-shop-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 class="text-2xl font-semibold">Shop</h1>`,
})
export class ShopPage {}
