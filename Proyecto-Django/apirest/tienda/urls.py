from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ProductoViewSet,
    CategoriaViewSet,
    RolViewSet,
    EstadoProductoViewSet,
    carrito_detalle,
    carrito_agregar_item,
    carrito_actualizar_item,
    carrito_eliminar_item,
    carrito_limpiar,
)

router = DefaultRouter()
router.register(r'productos', ProductoViewSet)
router.register(r'categorias', CategoriaViewSet)
router.register(r'roles', RolViewSet)
router.register(r'estadoproductos', EstadoProductoViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('carrito/', carrito_detalle, name='carrito_detalle'),
    path('carrito/items/', carrito_agregar_item, name='carrito_agregar_item'),
    path('carrito/items/<int:item_id>/', carrito_actualizar_item, name='carrito_actualizar_item'),
    path('carrito/items/<int:item_id>/delete/', carrito_eliminar_item, name='carrito_eliminar_item'),
    path('carrito/clear/', carrito_limpiar, name='carrito_limpiar'),
]