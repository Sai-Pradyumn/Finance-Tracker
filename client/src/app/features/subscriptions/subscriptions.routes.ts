import { Routes } from '@angular/router';

export const SUBSCRIPTIONS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./subscriptions-list/subscriptions-list.component').then(m => m.SubscriptionsListComponent) },
  { path: 'new', loadComponent: () => import('./subscription-form/subscription-form.component').then(m => m.SubscriptionFormComponent) },
  { path: ':id/edit', loadComponent: () => import('./subscription-form/subscription-form.component').then(m => m.SubscriptionFormComponent) },
];
