import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonItem, IonInput, IonButton, IonText,
  IonSegment, IonSegmentButton, IonLabel
} from '@ionic/angular/standalone';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../services/auth';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent,
    IonItem, IonInput, IonButton, IonText,
    IonSegment, IonSegmentButton, IonLabel,
    FormsModule, CommonModule]
})
export class LoginPage implements OnInit {

  email = ''; password = ''; name = ''; username = ''; mode: 'login' | 'register' = 'login'; error = '';

    constructor(private auth: Auth, private router: Router) {}

    ngOnInit(): void {}

    private extractErrorMessage(error: unknown, fallback: string): string {
      if (error instanceof HttpErrorResponse) {
        const body = error.error;
        if (body?.message) {
          return body.message;
        }

        if (body?.errors) {
          const firstField = Object.values(body.errors)[0];
          if (Array.isArray(firstField) && firstField.length > 0) {
            return firstField[0];
          }
        }
      }

      return fallback;
    }

    submit() {
      this.error = '';
      const email = this.email.trim();
      const password = this.password;
      console.log('login submit', { mode: this.mode, email, passwordLength: password.length });

      if (this.mode === 'register') {
        this.auth.register({
          name: this.name,
          email,
          password,
          username: this.username
        }).subscribe({
          next: res => { this.auth.setToken(res.token); this.router.navigateByUrl('/feed'); },
          error: error => this.error = this.extractErrorMessage(error, 'No se pudo registrar')
        });
      } else {
        this.auth.login(email, password).subscribe({
          next: res => { this.auth.setToken(res.token); this.router.navigateByUrl('/feed'); },
          error: error => this.error = this.extractErrorMessage(error, 'Credenciales inválidas')
        });
      }
    }

}
