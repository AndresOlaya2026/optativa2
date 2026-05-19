import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, forkJoin, timeout } from 'rxjs';
import { AuthService, AuthUser, ManagedUser, RolItem } from '../../services/auth';
import { ChangeDetectorRef } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-gestion-permisos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './gestion-permisos.html',
  styleUrl: './gestion-permisos.css',
})
export class GestionPermisos implements OnInit {
  usuarioActual: AuthUser | null = null;
  mostrarMenuSesion = false;
  usuarios: ManagedUser[] = [];
  roles: RolItem[] = [];
  cargando = false;
  mensaje = '';
  tipoMensaje: '' | 'ok' | 'error' = '';
  mensajesFila: Record<number, string> = {};
  tipoMensajeFila: Record<number, 'ok' | 'error'> = {};
  usuarioEditando: ManagedUser | null = null;
  guardandoModal = false;
  mensajeModal = '';
  tipoMensajeModal: '' | 'ok' | 'error' = '';
  formEdicion = {
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    rol_id: null as number | null,
    is_active: true,
    password: '',
  };

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private title: Title
  ) {}

  ngOnInit(): void {
    this.title.setTitle('Gestión de permisos de usuario');
    this.usuarioActual = this.authService.getUser();

    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return;
    }

    if (this.usuarioActual) {
      if (!this.usuarioActual.is_admin) {
        this.router.navigate(['/productos']);
        return;
      }
      this.cargarDatos();
      return;
    }

    this.cargando = true;
    this.authService.fetchMe().pipe(
      timeout(10000),
      finalize(() => {
        this.cargando = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (me) => {
        this.authService.saveUser(me);
        this.usuarioActual = me;
        if (!me.is_admin) {
          this.router.navigate(['/productos']);
          return;
        }
        this.cargarDatos();
        this.cdr.detectChanges();
      },
      error: () => {
        this.authService.logout();
        this.router.navigate(['/login']);
        this.cdr.detectChanges();
      }
    });
  }

  cargarDatos(): void {
    this.cargando = true;
    this.mensaje = '';
    this.tipoMensaje = '';

    forkJoin({
      usuarios: this.authService.listUsers(),
      roles: this.authService.listRoles(),
    })
      .pipe(
        timeout(10000),
        finalize(() => {
          this.cargando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: ({ usuarios, roles }) => {
          this.usuarios = usuarios;
          this.roles = roles;

          if (!usuarios.length) {
            this.mensaje = 'No hay usuarios para mostrar.';
            this.tipoMensaje = 'error';
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          if (err?.status === 401 || err?.status === 403) {
            this.authService.logout();
            this.router.navigate(['/login']);
            this.cdr.detectChanges();
            return;
          }

          this.mensaje = err?.error?.detail || 'No se pudo cargar la gestión de permisos.';
          this.tipoMensaje = 'error';
          this.cdr.detectChanges();
        },
      });
  }

  abrirModalEdicion(usuario: ManagedUser): void {
    this.usuarioEditando = usuario;
    this.mensajeModal = '';
    this.tipoMensajeModal = '';
    this.formEdicion = {
      username: usuario.username || '',
      first_name: usuario.first_name || '',
      last_name: usuario.last_name || '',
      email: usuario.email || '',
      rol_id: usuario.rol_id ?? null,
      is_active: !!usuario.is_active,
      password: '',
    };
    this.cdr.detectChanges();
  }

  cerrarModalEdicion(): void {
    this.usuarioEditando = null;
    this.guardandoModal = false;
    this.mensajeModal = '';
    this.tipoMensajeModal = '';
    this.cdr.detectChanges();
  }

  guardarEdicionModal(): void {
    if (!this.usuarioEditando) {
      return;
    }

    if (!this.formEdicion.rol_id) {
      this.mensajeModal = 'Selecciona un rol válido.';
      this.tipoMensajeModal = 'error';
      return;
    }

    const payload = {
      username: this.formEdicion.username,
      first_name: this.formEdicion.first_name,
      last_name: this.formEdicion.last_name,
      email: this.formEdicion.email,
      rol_id: this.formEdicion.rol_id,
      is_active: this.formEdicion.is_active,
      password: this.formEdicion.password.trim() || undefined,
    };

    const userId = this.usuarioEditando.id;
    this.guardandoModal = true;
    this.mensajeModal = '';
    this.tipoMensajeModal = '';

    this.authService.updateUserByAdmin(userId, payload).subscribe({
      next: (res) => {
        const usuario = this.usuarios.find((u) => u.id === userId);
        if (usuario) {
          usuario.username = res?.username ?? usuario.username;
          usuario.first_name = res?.first_name ?? usuario.first_name;
          usuario.last_name = res?.last_name ?? usuario.last_name;
          usuario.email = res?.email ?? usuario.email;
          usuario.rol_id = res?.rol_id ?? usuario.rol_id;
          usuario.rol = res?.rol ?? usuario.rol;
          usuario.is_active = typeof res?.is_active === 'boolean' ? res.is_active : usuario.is_active;
          this.mensajesFila[usuario.id] = 'Cambios guardados correctamente.';
          this.tipoMensajeFila[usuario.id] = 'ok';
          this.mensaje = `Usuario actualizado: ${usuario.username}.`;
          this.tipoMensaje = 'ok';
        }
        this.guardandoModal = false;
        this.cerrarModalEdicion();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoModal = false;
        this.mensajeModal = err?.error?.detail || 'No se pudo actualizar el usuario.';
        this.tipoMensajeModal = 'error';
        this.mensaje = this.mensajeModal;
        this.tipoMensaje = 'error';
        this.mensajesFila[userId] = this.mensajeModal;
        this.tipoMensajeFila[userId] = 'error';
        this.cdr.detectChanges();
      },
    });
  }

  volverProductos(): void {
    this.mostrarMenuSesion = false;
    this.router.navigate(['/productos']);
  }

  toggleMenuSesion(event: MouseEvent): void {
    event.stopPropagation();
    this.mostrarMenuSesion = !this.mostrarMenuSesion;
  }

  cerrarMenuSesion(event?: MouseEvent): void {
    event?.stopPropagation();
    this.mostrarMenuSesion = false;
  }

  cerrarSesion(): void {
    this.mostrarMenuSesion = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  getRoleIcon(rol: string | null | undefined): string {
    const value = (rol || '').trim().toLowerCase();
    if (value.includes('administrador')) return '/icons/administrador.png';
    if (value.includes('vendedor') || value.includes('cliente')) return '/icons/cliente.png';
    return '/icons/usuario.png';
  }
}
