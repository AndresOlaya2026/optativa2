import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';

import { AuthService, AuthUser } from '../../services/auth';
import { CarritoData, CarritoItem, CarritoService } from '../../services/carrito';
import { CategoriaItem, EstadoProductoItem, ProductoItem, ProductoService } from '../../services/producto';

@Component({
  selector: 'app-productos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class Productos implements OnInit {
  productos: ProductoItem[] = [];
  productosVisibles: ProductoItem[] = [];
  productoSeleccionado: ProductoItem | null = null;

  isAdmin = false;
  isVendedor = false;
  isUsuario = false;

  editando = false;
  guardando = false;
  mensajeEdicion = '';

  formEdit = {
    nombre: '',
    descripcion: '',
    precio: 0,
    habilitado: true,
    imagen_url: '',
  };

  filtroTexto = '';
  categoriaSeleccionada = '';
  filtroEstado: 'todos' | 'habilitados' | 'deshabilitados' = 'todos';
  vendedorSeleccionado = '';
  vistaVendedor: 'mis' | 'todos' = 'mis';
  esPantallaMovil = false;
  filtrosMovilAbiertos = false;

  categorias: CategoriaItem[] = [];
  estadosProducto: EstadoProductoItem[] = [];

  mostrarFormularioNuevo = false;
  mostrarGestionCatalogo = false;

  creandoNuevo = false;
  mensajeNuevo = '';

  formNuevo = {
    nombre: '',
    descripcion: '',
    precio: 0,
    categoria: '',
    estado: '',
    habilitado: true,
    imagen_url: '',
  };

  nuevaCategoriaNombre = '';
  nuevoEstadoNombre = '';
  creandoCategoria = false;
  creandoEstado = false;

  mensajeCategoria = '';
  mensajeEstado = '';
  mensajeCatalogo = '';
  mensajeOperacion = '';
  mensajeCarrito = '';

  tipoMensajeNuevo: '' | 'ok' | 'error' = '';
  tipoMensajeEdicion: '' | 'ok' | 'error' = '';
  tipoMensajeCategoria: '' | 'ok' | 'error' = '';
  tipoMensajeEstado: '' | 'ok' | 'error' = '';
  tipoMensajeCatalogo: '' | 'ok' | 'error' = '';
  tipoMensajeOperacion: '' | 'ok' | 'error' = '';
  tipoMensajeCarrito: '' | 'ok' | 'error' = '';

  private mensajeOperacionTimer: ReturnType<typeof setTimeout> | null = null;

  cargando = false;
  error = '';
  usuarioActual: AuthUser | null = null;

  carrito: CarritoData | null = null;
  cargandoCarrito = false;
  mostrarCarritoModal = false;
  mostrarMenuSesion = false;
  cantidadesPorProducto: Record<number, number> = {};

  constructor(
    private productoService: ProductoService,
    private authService: AuthService,
    private carritoService: CarritoService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private title: Title
  ) {}

  ngOnInit(): void {
    this.title.setTitle('Catalogo de productos');
    this.actualizarEstadoResponsive();

    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return;
    }

    this.authService.fetchMe().subscribe({
      next: (user) => {
        this.authService.saveUser(user);
        this.usuarioActual = user;
        this.isAdmin = !!user.is_admin;
        this.isVendedor = !!user.is_vendedor || (user.rol || '').toLowerCase().includes('vendedor') || (user.rol || '').toLowerCase().includes('cliente');
        this.isUsuario = !!user.is_usuario || (user.rol || '').toLowerCase() === 'usuario';

        if (this.isVendedor && !this.isAdmin) {
          // Vendedor entra por defecto en modo gestion de sus productos.
          this.vistaVendedor = 'mis';
        }

        if (this.isUsuario) {
          this.cargarCarrito();
        }

        this.cdr.detectChanges();
      },
      error: () => {
        this.authService.logout();
        this.router.navigate(['/login']);
        this.cdr.detectChanges();
      }
    });

    this.filtroTexto = '';
    this.cargarCategorias();
    this.cargarEstados();
    this.cargarProductos();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.actualizarEstadoResponsive();
  }

  get mostrarFiltrosToolbar(): boolean {
    return !this.esPantallaMovil || this.filtrosMovilAbiertos;
  }

  toggleFiltrosMovil(): void {
    if (!this.esPantallaMovil) return;
    this.filtrosMovilAbiertos = !this.filtrosMovilAbiertos;
  }

  private actualizarEstadoResponsive(): void {
    const esMovil = window.innerWidth <= 768;
    const cambioDeModo = this.esPantallaMovil !== esMovil;
    this.esPantallaMovil = esMovil;
    if (cambioDeModo) {
      this.filtrosMovilAbiertos = !esMovil;
    }
  }

  get puedeGestionarProductos(): boolean {
    return this.isAdmin || this.isVendedor;
  }

  get vendedoresDisponibles(): Array<{ id: number; nombre: string }> {
    const mapa = new Map<number, string>();
    for (const p of this.productos) {
      if (!p.vendedor_id) continue;
      const actual = mapa.get(p.vendedor_id);
      const nombre = (p.vendedor_username || '').trim();
      if (!actual || (nombre && actual.toLowerCase().includes('vendedor #'))) {
        mapa.set(p.vendedor_id, nombre || `Vendedor #${p.vendedor_id}`);
      }
    }

    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  get totalItemsCarrito(): number {
    return (this.carrito?.items || []).reduce((acc, item) => acc + item.cantidad, 0);
  }

  getCantidadSeleccionada(productoId: number): number {
    return this.cantidadesPorProducto[productoId] || 1;
  }

  cambiarCantidadSeleccionada(productoId: number, delta: number, event: MouseEvent): void {
    event.stopPropagation();
    const actual = this.getCantidadSeleccionada(productoId);
    const siguiente = Math.max(1, actual + delta);
    this.cantidadesPorProducto[productoId] = siguiente;
  }

  abrirCerrarCarrito(): void {
    if (!this.isUsuario) return;
    this.mostrarCarritoModal = !this.mostrarCarritoModal;
    if (this.mostrarCarritoModal) {
      this.cargarCarrito();
    }
  }

  cerrarCarritoModal(): void {
    this.mostrarCarritoModal = false;
  }

  cargarCategorias(): void {
    this.productoService.listarCategorias().subscribe({
      next: (data) => {
        this.categorias = (data ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre));
        this.cdr.detectChanges();
      },
      error: () => {
        this.categorias = [];
        this.cdr.detectChanges();
      }
    });
  }

  cargarEstados(): void {
    this.productoService.listarEstados().subscribe({
      next: (data) => {
        this.estadosProducto = (data ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre));
        if (!this.formNuevo.estado && this.estadosProducto.length) {
          this.formNuevo.estado = String(this.estadosProducto[0].id);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.estadosProducto = [];
        this.cdr.detectChanges();
      }
    });
  }

  cargarProductos(): void {
    this.cargando = true;
    this.error = '';

    this.productoService.listar()
      .pipe(
        timeout(10000),
        finalize(() => {
          this.cargando = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          this.productos = data ?? [];
          this.productosVisibles = [...this.productos];
          this.aplicarFiltros();
          this.cdr.detectChanges();
        },
        error: (err: { status?: number }) => {
          if (err?.status === 401 || err?.status === 403) {
            this.authService.logout();
            this.router.navigate(['/login']);
            this.cdr.detectChanges();
            return;
          }
          this.error = 'No se pudieron cargar los productos';
          this.cdr.detectChanges();
        }
      });
  }

  aplicarFiltros(): void {
    let lista = [...this.productos];

    if (this.isAdmin && this.vendedorSeleccionado) {
      const vendedorId = Number(this.vendedorSeleccionado);
      lista = lista.filter((p) => p.vendedor_id === vendedorId);
    }

    if (this.isVendedor && !this.isAdmin && this.usuarioActual) {
      if (this.vistaVendedor === 'mis') {
        lista = lista.filter((p) => p.vendedor_id === this.usuarioActual!.id);
      } else {
        // En modo cliente, vendedor solo ve productos habilitados como cualquier comprador.
        lista = lista.filter((p) => p.habilitado);
      }
    }

    if (!this.isAdmin && !this.isVendedor) {
      lista = lista.filter((p) => p.habilitado);
    }

    if (this.isAdmin || (this.isVendedor && this.vistaVendedor === 'mis')) {
      if (this.filtroEstado === 'habilitados') {
        lista = lista.filter((p) => p.habilitado);
      } else if (this.filtroEstado === 'deshabilitados') {
        lista = lista.filter((p) => !p.habilitado);
      }
    }

    if (this.categoriaSeleccionada) {
      const categoriaId = Number(this.categoriaSeleccionada);
      lista = lista.filter((p) => p.categoria === categoriaId);
    }

    const q = this.filtroTexto.trim().toLowerCase();
    if (!q) {
      this.productosVisibles = lista;
      return;
    }

    this.productosVisibles = lista.filter((p) =>
      p.nombre.toLowerCase().includes(q) ||
      (p.descripcion ?? '').toLowerCase().includes(q)
    );
  }

  cambiarVistaVendedor(vista: 'mis' | 'todos'): void {
    if (!this.isVendedor || this.isAdmin) return;
    this.vistaVendedor = vista;
    this.aplicarFiltros();
  }

  verDetalle(producto: ProductoItem): void {
    this.productoSeleccionado = producto;
    this.editando = false;
  }

  cerrarDetalle(): void {
    this.productoSeleccionado = null;
    this.editando = false;
  }

  canEditProduct(producto: ProductoItem | null): boolean {
    if (!producto) return false;
    if (this.isAdmin) return true;
    if (!this.isVendedor || !this.usuarioActual) return false;
    return !!producto.vendedor_id && producto.vendedor_id === this.usuarioActual.id;
  }

  iniciarEdicion(): void {
    if (!this.canEditProduct(this.productoSeleccionado) || !this.productoSeleccionado) return;

    this.mensajeEdicion = '';
    this.tipoMensajeEdicion = '';
    this.formEdit = {
      nombre: this.productoSeleccionado.nombre,
      descripcion: this.productoSeleccionado.descripcion ?? '',
      precio: this.productoSeleccionado.precio,
      habilitado: this.productoSeleccionado.habilitado,
      imagen_url: this.productoSeleccionado.imagen_url ?? '',
    };
    this.editando = true;
  }

  irGestionPermisos(): void {
    if (!this.isAdmin) return;
    this.router.navigate(['/gestion-permisos']);
  }

  toggleFormularioNuevo(): void {
    if (!this.puedeGestionarProductos) return;
    if (!this.mostrarFormularioNuevo) {
      this.mostrarGestionCatalogo = false;
    }
    this.mostrarFormularioNuevo = !this.mostrarFormularioNuevo;
    this.mensajeNuevo = '';
    if (!this.mostrarFormularioNuevo) {
      this.cerrarFormularioNuevo();
    }
  }

  toggleGestionCatalogo(): void {
    if (!this.isAdmin) return;
    if (!this.mostrarGestionCatalogo) {
      this.mostrarFormularioNuevo = false;
    }
    this.mostrarGestionCatalogo = !this.mostrarGestionCatalogo;
    if (!this.mostrarGestionCatalogo) {
      this.cerrarGestionCatalogo();
    }
  }

  cerrarFormularioNuevo(): void {
    this.mostrarFormularioNuevo = false;
    this.mensajeNuevo = '';
    this.tipoMensajeNuevo = '';
    this.reiniciarFormularioNuevo();
  }

  cerrarGestionCatalogo(): void {
    this.mostrarGestionCatalogo = false;
    this.mensajeCategoria = '';
    this.mensajeEstado = '';
    this.mensajeCatalogo = '';
    this.tipoMensajeCategoria = '';
    this.tipoMensajeEstado = '';
    this.tipoMensajeCatalogo = '';
    this.nuevaCategoriaNombre = '';
    this.nuevoEstadoNombre = '';
  }

  cerrarEdicionModal(): void {
    this.editando = false;
    this.mensajeEdicion = '';
    this.tipoMensajeEdicion = '';
  }

  cerrarSesion(): void {
    this.mostrarMenuSesion = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  toggleMenuSesion(event: MouseEvent): void {
    event.stopPropagation();
    this.mostrarMenuSesion = !this.mostrarMenuSesion;
  }

  cerrarMenuSesion(event?: MouseEvent): void {
    event?.stopPropagation();
    this.mostrarMenuSesion = false;
  }

  guardarEdicion(): void {
    if (!this.productoSeleccionado || !this.canEditProduct(this.productoSeleccionado)) return;

    const productoId = this.productoSeleccionado.id;

    this.mensajeOperacion = '';
    this.tipoMensajeOperacion = '';
    this.mensajeEdicion = '';
    this.tipoMensajeEdicion = '';
    this.guardando = true;

    this.productoService.actualizar(productoId, {
      nombre: this.formEdit.nombre,
      descripcion: this.formEdit.descripcion,
      precio: this.formEdit.precio,
      habilitado: this.formEdit.habilitado,
      imagen_url: this.formEdit.imagen_url.trim() || null,
    }).pipe(
      timeout(8000),
      finalize(() => {
        this.guardando = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (actualizado) => {
        this.productos = this.productos.map((p) => p.id === actualizado.id ? actualizado : p);
        this.aplicarFiltros();
        this.setMensajeOperacion('Se ha guardado con exito el cambio.', 'ok');
        this.cerrarDetalle();
        this.cdr.detectChanges();
      },
      error: (err: { status?: number; name?: string; error?: { detail?: string } }) => {
        if (err?.status === 401 || err?.status === 403) {
          this.authService.logout();
          this.router.navigate(['/login']);
          this.cdr.detectChanges();
          return;
        }
        this.mensajeEdicion = err?.name === 'TimeoutError'
          ? 'El servidor tardo demasiado en responder. Intenta nuevamente.'
          : (err?.error?.detail || 'No se pudo actualizar el producto');
        this.tipoMensajeEdicion = 'error';
        this.cdr.detectChanges();
      }
    });
  }

  private setMensajeOperacion(texto: string, tipo: 'ok' | 'error' = 'ok'): void {
    this.mensajeOperacion = texto;
    this.tipoMensajeOperacion = tipo;
    if (this.mensajeOperacionTimer) {
      clearTimeout(this.mensajeOperacionTimer);
    }
    this.mensajeOperacionTimer = setTimeout(() => {
      this.mensajeOperacion = '';
      this.tipoMensajeOperacion = '';
      this.cdr.detectChanges();
    }, 4000);
  }

  crearCategoriaRapida(): void {
    if (!this.isAdmin || this.creandoCategoria) return;
    const nombre = this.nuevaCategoriaNombre.trim();
    if (!nombre) {
      this.mensajeCategoria = 'Escribe un nombre de categoria.';
      this.tipoMensajeCategoria = 'error';
      return;
    }

    this.creandoCategoria = true;
    this.mensajeCategoria = '';
    this.mensajeCatalogo = '';
    this.tipoMensajeCategoria = '';
    this.tipoMensajeCatalogo = '';

    this.productoService
      .crearCategoria({ nombre })
      .pipe(
        timeout(8000),
        finalize(() => {
          this.creandoCategoria = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (nueva) => {
          this.cargarCategorias();
          if (nueva?.id) {
            this.formNuevo.categoria = String(nueva.id);
          }
          this.nuevaCategoriaNombre = '';
          this.mensajeCategoria = 'Categoria guardada correctamente.';
          this.mensajeCatalogo = 'Se actualizo la categoria correctamente.';
          this.tipoMensajeCategoria = 'ok';
          this.tipoMensajeCatalogo = 'ok';
        },
        error: (err: { name?: string; error?: { nombre?: string[]; detail?: string } }) => {
          this.mensajeCategoria = this.getMensajeErrorCatalogo(err, 'la categoria');
          this.tipoMensajeCategoria = 'error';
          this.tipoMensajeCatalogo = 'error';
        }
      });
  }

  crearEstadoRapido(): void {
    if (!this.isAdmin || this.creandoEstado) return;
    const nombre = this.nuevoEstadoNombre.trim();
    if (!nombre) {
      this.mensajeEstado = 'Escribe un nombre de estado.';
      this.tipoMensajeEstado = 'error';
      return;
    }

    this.creandoEstado = true;
    this.mensajeEstado = '';
    this.mensajeCatalogo = '';
    this.tipoMensajeEstado = '';
    this.tipoMensajeCatalogo = '';

    this.productoService
      .crearEstado({ nombre })
      .pipe(
        timeout(8000),
        finalize(() => {
          this.creandoEstado = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (nuevo) => {
          this.cargarEstados();
          if (nuevo?.id) {
            this.formNuevo.estado = String(nuevo.id);
          }
          this.nuevoEstadoNombre = '';
          this.mensajeEstado = 'Estado guardado correctamente.';
          this.mensajeCatalogo = 'Se actualizo el estado correctamente.';
          this.tipoMensajeEstado = 'ok';
          this.tipoMensajeCatalogo = 'ok';
        },
        error: (err: { name?: string; error?: { nombre?: string[]; detail?: string } }) => {
          this.mensajeEstado = this.getMensajeErrorCatalogo(err, 'el estado');
          this.tipoMensajeEstado = 'error';
          this.tipoMensajeCatalogo = 'error';
        }
      });
  }

  private getMensajeErrorCatalogo(err: { name?: string; error?: { nombre?: string[]; detail?: string } }, entidad: string): string {
    if (err?.name === 'TimeoutError') {
      return `El servidor tardo demasiado en guardar ${entidad}. Intenta nuevamente.`;
    }
    if (Array.isArray(err?.error?.nombre) && err.error.nombre.length) {
      return String(err.error.nombre[0]);
    }
    if (err?.error?.detail) {
      return String(err.error.detail);
    }
    return `No se pudo guardar ${entidad}.`;
  }

  crearProducto(): void {
    if (!this.puedeGestionarProductos || this.creandoNuevo) return;

    const nombre = this.formNuevo.nombre.trim();
    const categoria = Number(this.formNuevo.categoria);
    const estado = Number(this.formNuevo.estado);
    if (!nombre || !categoria || !estado || this.formNuevo.precio <= 0) {
      this.mensajeNuevo = 'Completa nombre, precio, categoria y estado para crear el producto.';
      this.tipoMensajeNuevo = 'error';
      return;
    }

    this.creandoNuevo = true;
    this.mensajeNuevo = '';
    this.tipoMensajeNuevo = '';

    this.productoService
      .crear({
        nombre,
        descripcion: this.formNuevo.descripcion?.trim() || '',
        precio: Number(this.formNuevo.precio),
        categoria,
        estado,
        habilitado: this.formNuevo.habilitado,
        imagen_url: this.formNuevo.imagen_url?.trim() || null,
      })
      .pipe(
        timeout(8000),
        finalize(() => {
          this.creandoNuevo = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (nuevo) => {
          this.productos = [nuevo, ...this.productos];
          this.aplicarFiltros();
          this.setMensajeOperacion('Se guardo correctamente el producto.', 'ok');
          this.reiniciarFormularioNuevo();
          this.cerrarFormularioNuevo();
        },
        error: (err: { name?: string; error?: { detail?: string } }) => {
          this.mensajeNuevo = err?.name === 'TimeoutError'
            ? 'El servidor tardo demasiado en responder. Intenta nuevamente.'
            : (err?.error?.detail || 'No se pudo crear el producto');
          this.tipoMensajeNuevo = 'error';
        }
      });
  }

  reiniciarFormularioNuevo(): void {
    this.formNuevo = {
      nombre: '',
      descripcion: '',
      precio: 0,
      categoria: '',
      estado: this.estadosProducto.length ? String(this.estadosProducto[0].id) : '',
      habilitado: true,
      imagen_url: '',
    };
    this.nuevaCategoriaNombre = '';
    this.nuevoEstadoNombre = '';
  }

  cargarCarrito(): void {
    if (!this.isUsuario) return;

    this.cargandoCarrito = true;
    this.carritoService.obtenerCarrito()
      .pipe(finalize(() => {
        this.cargandoCarrito = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: (data) => {
          this.carrito = data;
          this.cdr.detectChanges();
        },
        error: () => {
          this.carrito = null;
          this.mensajeCarrito = 'No se pudo cargar el carrito.';
          this.tipoMensajeCarrito = 'error';
          this.cdr.detectChanges();
        }
      });
  }

  agregarAlCarrito(producto: ProductoItem, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.isUsuario) return;
    const cantidad = this.getCantidadSeleccionada(producto.id);

    this.carritoService.agregarItem(producto.id, cantidad).subscribe({
      next: (data) => {
        this.carrito = data;
        this.cantidadesPorProducto[producto.id] = 1;
        this.mensajeCarrito = `Producto agregado al carrito (${cantidad}).`;
        this.tipoMensajeCarrito = 'ok';
        this.cdr.detectChanges();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.mensajeCarrito = err?.error?.detail || 'No se pudo agregar el producto.';
        this.tipoMensajeCarrito = 'error';
        this.cdr.detectChanges();
      }
    });
  }

  actualizarCantidadCarrito(item: CarritoItem, cantidad: number): void {
    if (!this.isUsuario) return;
    if (cantidad < 1) {
      this.eliminarDelCarrito(item.id);
      return;
    }

    this.carritoService.actualizarItem(item.id, cantidad).subscribe({
      next: (data) => {
        this.carrito = data;
        this.cdr.detectChanges();
      },
      error: () => {
        this.mensajeCarrito = 'No se pudo actualizar la cantidad.';
        this.tipoMensajeCarrito = 'error';
        this.cdr.detectChanges();
      }
    });
  }

  eliminarDelCarrito(itemId: number): void {
    if (!this.isUsuario) return;

    this.carritoService.eliminarItem(itemId).subscribe({
      next: (data) => {
        this.carrito = data;
        this.mensajeCarrito = 'Item eliminado del carrito.';
        this.tipoMensajeCarrito = 'ok';
        this.cdr.detectChanges();
      },
      error: () => {
        this.mensajeCarrito = 'No se pudo eliminar el item.';
        this.tipoMensajeCarrito = 'error';
        this.cdr.detectChanges();
      }
    });
  }

  vaciarCarrito(): void {
    if (!this.isUsuario) return;

    this.carritoService.limpiarCarrito().subscribe({
      next: (data) => {
        this.carrito = data;
        this.mensajeCarrito = 'Carrito vaciado.';
        this.tipoMensajeCarrito = 'ok';
        this.cdr.detectChanges();
      },
      error: () => {
        this.mensajeCarrito = 'No se pudo vaciar el carrito.';
        this.tipoMensajeCarrito = 'error';
        this.cdr.detectChanges();
      }
    });
  }

  getImagen(p: ProductoItem): string {
    if (p.imagen_url) return p.imagen_url;
    if (p.imagen) return p.imagen;
    return 'https://via.placeholder.com/600x400?text=Sin+imagen';
  }

  getRoleIcon(rol: string | null | undefined): string {
    const value = (rol || '').trim().toLowerCase();
    if (value.includes('administrador')) return '/icons/administrador.png';
    if (value.includes('vendedor') || value.includes('cliente')) return '/icons/cliente.png';
    if (value.includes('usuario')) return '/icons/usuario.png';
    return '/icons/usuario.png';
  }
}
