import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface AuthUser {
  id: number;
  username: string;
  rol: string | null;
  is_admin: boolean;
  is_vendedor?: boolean;
  is_usuario?: boolean;
}

export interface ManagedUser {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  rol_id: number | null;
  rol: string | null;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface RolItem {
  id: number;
  nombre: string;
}

export interface AdminUserUpdatePayload {
  username?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  rol_id?: number | null;
  is_active?: boolean;
  password?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {

  private apiUrl = 'http://127.0.0.1:8000/api/auth/token/';
  private meUrl = 'http://127.0.0.1:8000/api/auth/me/';
  private registerUrl = 'http://127.0.0.1:8000/api/auth/register/';
  private usersUrl = 'http://127.0.0.1:8000/api/auth/users/';
  private rolesUrl = 'http://127.0.0.1:8000/api/roles/';

  constructor(private http: HttpClient) {}

  // 🔐 Login
  login(username: string, password: string): Observable<any> {
    return this.http.post(this.apiUrl, {
      username,
      password
    });
  }

  // 💾 Guardar token
  saveToken(token: string) {
    localStorage.setItem('token', token);
  }

  saveUser(user: AuthUser) {
    localStorage.setItem('auth_user', JSON.stringify(user));
  }

  clearUser() {
    localStorage.removeItem('auth_user');
  }

  getUser(): AuthUser | null {
    const raw = localStorage.getItem('auth_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }

  fetchMe(): Observable<AuthUser> {
    return this.http.get<AuthUser>(this.meUrl);
  }

  register(username: string, password: string, first_name: string, last_name: string, email: string): Observable<any> {
    return this.http.post(this.registerUrl, { username, password, first_name, last_name, email });
  }

  listUsers(): Observable<ManagedUser[]> {
    return this.http
      .get<ManagedUser[] | { results?: ManagedUser[]; value?: ManagedUser[] }>(this.usersUrl)
      .pipe(
        map((resp) => {
          if (Array.isArray(resp)) return resp;
          if (Array.isArray(resp.results)) return resp.results;
          if (Array.isArray(resp.value)) return resp.value;
          return [];
        })
      );
  }

  listRoles(): Observable<RolItem[]> {
    return this.http
      .get<RolItem[] | { results?: RolItem[]; value?: RolItem[] }>(this.rolesUrl)
      .pipe(
        map((resp) => {
          if (Array.isArray(resp)) return resp;
          if (Array.isArray(resp.results)) return resp.results;
          if (Array.isArray(resp.value)) return resp.value;
          return [];
        })
      );
  }

  setUserRole(userId: number, rolId: number): Observable<any> {
    return this.http.patch(`${this.usersUrl}${userId}/role/`, { rol_id: rolId });
  }

  updateUserByAdmin(userId: number, payload: AdminUserUpdatePayload): Observable<any> {
    return this.http.patch(`${this.usersUrl}${userId}/`, payload);
  }

  // 📤 Obtener token
  getToken(): string | null {
    return localStorage.getItem('token');
  }

  // 🚪 Logout
  logout() {
    localStorage.removeItem('token');
    this.clearUser();
  }

  // 🔎 Verificar si está logueado
  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;

    if (this.isTokenExpired(token)) {
      this.logout();
      return false;
    }

    return true;
  }

  isAdmin(): boolean {
    const user = this.getUser();
    return !!user?.is_admin;
  }

  private isTokenExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const now = Math.floor(Date.now() / 1000);
      return typeof payload.exp !== 'number' || payload.exp <= now;
    } catch {
      return true;
    }
  }
}