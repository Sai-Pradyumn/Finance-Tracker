import { Routes } from '@angular/router';

export const BUDGETS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./budgets-list/budgets-list.component').then(m => m.BudgetsListComponent) },
  { path: 'new', loadComponent: () => import('./budget-form/budget-form.component').then(m => m.BudgetFormComponent) },
  { path: ':id/edit', loadComponent: () => import('./budget-form/budget-form.component').then(m => m.BudgetFormComponent) },
];
