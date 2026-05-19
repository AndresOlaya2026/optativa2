import { Routes } from '@angular/router';
import { Login } from './paginas/login/login';
import { Productos } from './paginas/productos/productos';
import { authGuard, authMatchGuard } from './guards/auth-guard';
import { adminGuard } from './guards/admin-guard';
import { GestionPermisos } from './paginas/gestion-permisos/gestion-permisos';

export const routes: Routes = [
	{ path: '', redirectTo: 'login', pathMatch: 'full' },
	{ path: 'login', component: Login },
	{ path: 'productos', component: Productos, canActivate: [authGuard], canMatch: [authMatchGuard] },
	{ path: 'gestion-permisos', component: GestionPermisos, canActivate: [adminGuard] },
	{ path: '**', redirectTo: 'login' },
];
