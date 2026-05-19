import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ProductoItem {
	id: number;
	nombre: string;
	descripcion: string | null;
	imagen: string | null;
	imagen_url: string | null;
	precio: number;
	categoria: number;
	estado: number;
	vendedor_id?: number | null;
	vendedor_username?: string | null;
	habilitado: boolean;
}

export interface CategoriaItem {
	id: number;
	nombre: string;
}

export interface EstadoProductoItem {
	id: number;
	nombre: string;
}

@Injectable({
providedIn: 'root',
})
export class ProductoService {
	private apiUrl = 'http://127.0.0.1:8000/api/productos/';
	private categoriasUrl = 'http://127.0.0.1:8000/api/categorias/';
	private estadosUrl = 'http://127.0.0.1:8000/api/estadoproductos/';

	constructor(private http: HttpClient) {}

listar(): Observable<ProductoItem[]> {
	return this.http
		.get<ProductoItem[] | { results?: ProductoItem[]; value?: ProductoItem[] }>(this.apiUrl)
		.pipe(
			map((resp) => {
				if (Array.isArray(resp)) return resp;
				if (Array.isArray(resp.results)) return resp.results;
				if (Array.isArray(resp.value)) return resp.value;
				return [];
			})
		);
	}

	actualizar(id: number, payload: Partial<ProductoItem>): Observable<ProductoItem> {
		return this.http.patch<ProductoItem>(`${this.apiUrl}${id}/`, payload);
	}

	crear(payload: Partial<ProductoItem>): Observable<ProductoItem> {
		return this.http.post<ProductoItem>(this.apiUrl, payload);
	}

	crearCategoria(payload: Partial<CategoriaItem>): Observable<CategoriaItem> {
		return this.http.post<CategoriaItem>(this.categoriasUrl, payload);
	}

	crearEstado(payload: Partial<EstadoProductoItem>): Observable<EstadoProductoItem> {
		return this.http.post<EstadoProductoItem>(this.estadosUrl, payload);
	}

	listarCategorias(): Observable<CategoriaItem[]> {
		return this.http
			.get<CategoriaItem[] | { results?: CategoriaItem[]; value?: CategoriaItem[] }>(this.categoriasUrl)
			.pipe(
				map((resp) => {
					if (Array.isArray(resp)) return resp;
					if (Array.isArray(resp.results)) return resp.results;
					if (Array.isArray(resp.value)) return resp.value;
					return [];
				})
			);
	}

	listarEstados(): Observable<EstadoProductoItem[]> {
		return this.http
			.get<EstadoProductoItem[] | { results?: EstadoProductoItem[]; value?: EstadoProductoItem[] }>(this.estadosUrl)
			.pipe(
				map((resp) => {
					if (Array.isArray(resp)) return resp;
					if (Array.isArray(resp.results)) return resp.results;
					if (Array.isArray(resp.value)) return resp.value;
					return [];
				})
			);
	}
}