import { Component } from '@angular/core';
import { AuthService } from '../../services/auth'; // ajusta ruta
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { timeout } from 'rxjs';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {

  username: string = '';
  password: string = '';
  registroUsername: string = '';
  registroFirstName: string = '';
  registroLastName: string = '';
  registroEmail: string = '';
  registroPassword: string = '';
  registroPassword2: string = '';
  errorLogin: string = '';
  errorRegistro: string = '';
  mensajeRegistro: string = '';
  enviando = false;
  modoRegistro = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  login() {
    if (this.enviando) return;

    this.enviando = true;
    this.errorLogin = '';

    this.authService.login(this.username, this.password)
      .pipe(timeout(3000))
      .subscribe({
        next: (res) => {
          this.authService.saveToken(res.access);
          this.authService.clearUser();

          // Carga perfil real y luego navega para evitar mostrar permisos de otra sesión.
          this.authService.fetchMe().pipe(timeout(3000)).subscribe({
            next: (user) => {
              this.authService.saveUser(user);
              this.router.navigate(['/productos']);
              this.enviando = false;
            },
            error: (err) => {
              this.authService.logout();
              this.errorLogin = err?.name === 'TimeoutError'
                ? 'La validación del perfil tardó demasiado. Intenta nuevamente.'
                : 'No se pudo validar el perfil del usuario.';
              this.password = '';
              console.error('No se pudo cargar el perfil del usuario', err);
              this.enviando = false;
            }
          });
        },
        error: (err) => {
          if (err?.name === 'TimeoutError') {
            this.errorLogin = 'El servidor tardó demasiado. Vuelve a escribir tus credenciales.';
          } else if (err?.status === 401) {
            this.errorLogin = 'Credenciales inválidas. Verifica usuario y contraseña.';
          } else {
            this.errorLogin = 'No se pudo iniciar sesión. Intenta nuevamente.';
          }
          this.password = '';
          if (err?.status === 401) {
            this.username = '';
          }
          this.modoRegistro = false;
          console.error('Error login', err);
          this.enviando = false;
        }
      });
  }

  cambiarModoRegistro(valor: boolean) {
    this.modoRegistro = valor;
    this.errorLogin = '';
    this.errorRegistro = '';
    this.mensajeRegistro = '';
  }

  registrar() {
    if (this.enviando) return;

    this.errorRegistro = '';
    this.mensajeRegistro = '';

    if (!this.registroUsername || !this.registroFirstName || !this.registroLastName || !this.registroEmail || !this.registroPassword) {
      this.errorRegistro = 'Completa todos los campos del registro.';
      return;
    }

    if (!this.registroEmail.includes('@')) {
      this.errorRegistro = 'Ingresa un correo válido.';
      return;
    }

    if (this.registroPassword.length < 6) {
      this.errorRegistro = 'La contraseña debe tener mínimo 6 caracteres.';
      return;
    }

    if (this.registroPassword !== this.registroPassword2) {
      this.errorRegistro = 'Las contraseñas no coinciden.';
      return;
    }

    this.enviando = true;
    this.authService.register(
      this.registroUsername,
      this.registroPassword,
      this.registroFirstName,
      this.registroLastName,
      this.registroEmail
    ).subscribe({
      next: () => {
        const usernameCreado = this.registroUsername;
        this.mensajeRegistro = 'Usuario creado correctamente. Ahora pruebe a iniciar sesión.';
        this.username = usernameCreado;
        this.password = '';
        this.registroUsername = '';
        this.registroFirstName = '';
        this.registroLastName = '';
        this.registroEmail = '';
        this.registroPassword = '';
        this.registroPassword2 = '';
        this.enviando = false;
        this.modoRegistro = false;
      },
      error: (err) => {
        this.errorRegistro = err?.error?.detail || 'No se pudo crear el usuario.';
        this.enviando = false;
      }
    });
  }
}