import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Hud } from './shared/hud/hud.component';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Hud],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col md:flex-row">
      <nav
        class="order-last md:order-first fixed bottom-0 inset-x-0 md:static md:w-52 z-10
               flex md:flex-col justify-around md:justify-start gap-1 p-2
               bg-[var(--ql-panel)] border-t md:border-t-0 md:border-r border-[var(--ql-border)]"
      >
        <div class="hidden md:block px-3 py-4 text-lg font-bold tracking-wide text-[var(--ql-gold)]">
          ⚔️ Quest Log
        </div>
        @for (item of nav; track item.path) {
          <a
            [routerLink]="item.path"
            routerLinkActive="!bg-violet-900/60 !text-white"
            class="flex flex-col md:flex-row items-center gap-1 md:gap-3 px-3 py-2 rounded-lg
                   text-xs md:text-sm text-zinc-400 hover:bg-white/5 no-underline"
          >
            <span class="material-symbols-outlined">{{ item.icon }}</span>
            <span>{{ item.label }}</span>
          </a>
        }
      </nav>
      <div class="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <app-hud />
        <main class="flex-1 w-full max-w-4xl mx-auto p-4 md:p-6">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class App {
  protected readonly nav: NavItem[] = [
    { path: '/today', label: 'Today', icon: 'today' },
    { path: '/quests', label: 'Quests', icon: 'map' },
    { path: '/shop', label: 'Shop', icon: 'storefront' },
    { path: '/profile', label: 'Profile', icon: 'person' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
  ];
}
