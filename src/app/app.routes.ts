import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  {
    path: 'today',
    title: 'Today · Quest Log',
    loadComponent: () => import('./features/today/today.page').then((m) => m.TodayPage),
  },
  {
    path: 'quests',
    title: 'Quest Map · Quest Log',
    loadComponent: () => import('./features/quests/quest-map.page').then((m) => m.QuestMapPage),
  },
  {
    path: 'quests/:id',
    title: 'Quest · Quest Log',
    loadComponent: () =>
      import('./features/quests/goal-detail.page').then((m) => m.GoalDetailPage),
  },
  {
    path: 'shop',
    title: 'Shop · Quest Log',
    loadComponent: () => import('./features/shop/shop.page').then((m) => m.ShopPage),
  },
  {
    path: 'profile',
    title: 'Profile · Quest Log',
    loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
  },
  {
    path: 'settings',
    title: 'Settings · Quest Log',
    loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: 'today' },
];
