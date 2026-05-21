import { Routes } from '@angular/router';

export const GOALS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./goals-list/goals-list.component').then(m => m.GoalsListComponent) },
  { path: 'new', loadComponent: () => import('./goal-form/goal-form.component').then(m => m.GoalFormComponent) },
  { path: ':id/edit', loadComponent: () => import('./goal-form/goal-form.component').then(m => m.GoalFormComponent) },
];
