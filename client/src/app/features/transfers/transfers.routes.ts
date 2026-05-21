import { Routes } from '@angular/router';

export const TRANSFERS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./transfer-list/transfer-list.component').then(m => m.TransferListComponent),
  },
  {
    path: 'new',
    loadComponent: () => import('./transfer-form/transfer-form.component').then(m => m.TransferFormComponent),
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./transfer-form/transfer-form.component').then(m => m.TransferFormComponent),
  },
];
