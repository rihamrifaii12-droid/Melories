import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { CompositionDetailPage } from './pages/composition-detail/composition-detail';
import { CompositionsPage } from './pages/compositions/compositions';
import { LoginPage } from './pages/login/login';
import { RegisterPage } from './pages/register/register';

import { pendingStudioChanges } from './pages/studio/studio.guard';

const studioRoute = {
  loadComponent: () => import('./pages/studio/studio').then((module) => module.StudioPage),
  canActivate: [authGuard],
  canDeactivate: [pendingStudioChanges],
};

export const routes: Routes = [
  { path: 'studio/:id', ...studioRoute },
  { path: 'studio', ...studioRoute },
  { path: 'login', component: LoginPage },
  { path: 'register', component: RegisterPage },
  { path: 'compositions', component: CompositionsPage, canActivate: [authGuard] },
  {
    path: 'compositions/:id',
    component: CompositionDetailPage,
    canActivate: [authGuard],
  },
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/home/home').then((module) => module.HomePage) },
  { path: 'instruments', loadComponent: () => import('./pages/instruments/instruments').then((module) => module.InstrumentsPage) },
  { path: 'credits', loadComponent: () => import('./pages/credits/credits').then((module) => module.CreditsPage) },
  { path: '**', redirectTo: '/' },
];
