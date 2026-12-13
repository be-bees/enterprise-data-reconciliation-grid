import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/reconciliation/reconciliation-workspace.component').then(
        (m) => m.ReconciliationWorkspaceComponent
      ),
  },
];
