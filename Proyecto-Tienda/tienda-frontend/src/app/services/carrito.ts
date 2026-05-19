import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CarritoItem {
  id: number;
  producto: number;
  producto_nombre: string;
  producto_precio: number;
  producto_imagen_url: string | null;
  cantidad: number;
}

export interface CarritoData {
  id: number;
  usuario: number;
  items: CarritoItem[];
  total: number;
  creado_en: string;
  actualizado_en: string;
}

@Injectable({
  providedIn: 'root',
})
export class CarritoService {
  private carritoUrl = 'http://127.0.0.1:8000/api/carrito/';
  private carritoItemsUrl = 'http://127.0.0.1:8000/api/carrito/items/';
  private carritoClearUrl = 'http://127.0.0.1:8000/api/carrito/clear/';

  constructor(private http: HttpClient) {}

  obtenerCarrito(): Observable<CarritoData> {
    return this.http.get<CarritoData>(this.carritoUrl);
  }

  agregarItem(productoId: number, cantidad = 1): Observable<CarritoData> {
    return this.http.post<CarritoData>(this.carritoItemsUrl, {
      producto_id: productoId,
      cantidad,
    });
  }

  actualizarItem(itemId: number, cantidad: number): Observable<CarritoData> {
    return this.http.patch<CarritoData>(`${this.carritoItemsUrl}${itemId}/`, { cantidad });
  }

  eliminarItem(itemId: number): Observable<CarritoData> {
    return this.http.delete<CarritoData>(`${this.carritoItemsUrl}${itemId}/delete/`);
  }

  limpiarCarrito(): Observable<CarritoData> {
    return this.http.delete<CarritoData>(this.carritoClearUrl);
  }
}
