from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
import requests

from .models import Carrito, CarritoItem, Categoria, EstadoProducto, Producto, Rol
from .permissions import EsAdmin
from .serializers import (
    CarritoSerializer,
    CategoriaSerializer,
    EstadoProductoSerializer,
    ProductoSerializer,
    RolSerializer,
)


def _rol_nombre(user):
    if not user or not user.is_authenticated or not getattr(user, 'rol', None):
        return ''
    return (user.rol.nombre or '').strip().lower()


def _is_admin(user):
    return _rol_nombre(user) == 'administrador'


def _is_vendedor(user):
    return _rol_nombre(user) in ('vendedor', 'cliente')


def _is_usuario(user):
    return _rol_nombre(user) == 'usuario'


def _puede_usar_carrito(user):
    return _is_usuario(user)


class ProductoViewSet(viewsets.ModelViewSet):
    queryset = Producto.objects.all()
    serializer_class = ProductoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Producto.objects.select_related('categoria', 'estado', 'vendedor').all().order_by('-id')

        if _is_admin(user):
            return qs
        if _is_vendedor(user):
            return qs.filter(Q(habilitado=True) | Q(vendedor=user)).distinct()
        return qs.filter(habilitado=True)

    def perform_create(self, serializer):
        user = self.request.user
        if not (_is_admin(user) or _is_vendedor(user)):
            raise PermissionDenied('Solo vendedores o administradores pueden publicar productos.')

        if _is_admin(user):
            serializer.save()
            return

        serializer.save(vendedor=user)

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()

        if _is_admin(user):
            serializer.save()
            return

        if _is_vendedor(user) and instance.vendedor_id == user.id:
            serializer.save(vendedor=user)
            return

        raise PermissionDenied('Solo puedes editar tus propios productos.')

    def perform_destroy(self, instance):
        user = self.request.user
        if _is_admin(user):
            instance.delete()
            return
        if _is_vendedor(user) and instance.vendedor_id == user.id:
            instance.delete()
            return
        raise PermissionDenied('Solo puedes eliminar tus propios productos.')

    @action(detail=True, methods=['patch'])
    def habilitar(self, request, pk=None):
        producto = self.get_object()
        user = request.user
        if not (_is_admin(user) or (_is_vendedor(user) and producto.vendedor_id == user.id)):
            return Response({'detail': 'Sin permisos para habilitar este producto.'}, status=status.HTTP_403_FORBIDDEN)

        producto.habilitado = True
        producto.save(update_fields=['habilitado'])
        return Response({'mensaje': 'Producto habilitado'})

    @action(detail=True, methods=['patch'])
    def deshabilitar(self, request, pk=None):
        producto = self.get_object()
        user = request.user
        if not (_is_admin(user) or (_is_vendedor(user) and producto.vendedor_id == user.id)):
            return Response({'detail': 'Sin permisos para deshabilitar este producto.'}, status=status.HTTP_403_FORBIDDEN)

        producto.habilitado = False
        producto.save(update_fields=['habilitado'])
        return Response({'mensaje': 'Producto deshabilitado'})


def subir_imagen_a_imgbb(imagen_file):
    api_key = getattr(settings, 'IMGBB_API_KEY', None)
    if not api_key:
        print('Error: No se encontro IMGBB_API_KEY en settings')
        return None

    url = 'https://api.imgbb.com/1/upload'
    payload = {
        'key': api_key,
        'expiration': 0,
    }
    files = {
        'image': (imagen_file.name, imagen_file, imagen_file.content_type)
    }

    try:
        response = requests.post(url, data=payload, files=files, timeout=30)
        response.raise_for_status()
        data = response.json()
        if data.get('success'):
            return data['data']['url']
        print('Error en ImgBB:', data.get('error', {}).get('message'))
        return None
    except Exception as e:
        print('Excepcion al subir a ImgBB:', str(e))
        return None


class CategoriaViewSet(viewsets.ModelViewSet):
    queryset = Categoria.objects.all().order_by('nombre')
    serializer_class = CategoriaSerializer
    permission_classes = [IsAuthenticated, EsAdmin]


class RolViewSet(viewsets.ModelViewSet):
    queryset = Rol.objects.all().order_by('nombre')
    serializer_class = RolSerializer
    permission_classes = [IsAuthenticated, EsAdmin]


class EstadoProductoViewSet(viewsets.ModelViewSet):
    queryset = EstadoProducto.objects.all().order_by('nombre')
    serializer_class = EstadoProductoSerializer
    permission_classes = [IsAuthenticated, EsAdmin]


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def auth_me(request):
    user = request.user
    rol_original = (user.rol.nombre or '').strip() if getattr(user, 'rol', None) else ''
    rol = rol_original.lower()
    return Response({
        'id': user.id,
        'username': user.username,
        'rol': rol_original or None,
        'is_admin': rol == 'administrador',
        'is_vendedor': rol in ('vendedor', 'cliente'),
        'is_usuario': rol == 'usuario',
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def auth_register(request):
    username = (request.data.get('username') or '').strip()
    first_name = (request.data.get('first_name') or '').strip()
    last_name = (request.data.get('last_name') or '').strip()
    email = (request.data.get('email') or '').strip()
    password = request.data.get('password') or ''

    if not username or not first_name or not last_name or not email or not password:
        return Response({'detail': 'username, first_name, last_name, email y password son obligatorios.'}, status=status.HTTP_400_BAD_REQUEST)

    if '@' not in email:
        return Response({'detail': 'El email no es valido.'}, status=status.HTTP_400_BAD_REQUEST)

    if len(password) < 6:
        return Response({'detail': 'La contrasena debe tener al menos 6 caracteres.'}, status=status.HTTP_400_BAD_REQUEST)

    User = get_user_model()
    if User.objects.filter(username=username).exists():
        return Response({'detail': 'El usuario ya existe.'}, status=status.HTTP_400_BAD_REQUEST)

    rol_usuario, _ = Rol.objects.get_or_create(nombre='Usuario')
    user = User.objects.create_user(
        username=username,
        password=password,
        first_name=first_name,
        last_name=last_name,
        email=email,
        rol=rol_usuario,
    )

    return Response({
        'id': user.id,
        'username': user.username,
        'rol': user.rol.nombre if user.rol else None,
        'mensaje': 'Usuario creado. Un administrador puede cambiar su rol.'
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def auth_users(request):
    if not _is_admin(request.user):
        return Response({'detail': 'Solo administradores.'}, status=status.HTTP_403_FORBIDDEN)

    User = get_user_model()
    users = User.objects.select_related('rol').all().order_by('id')
    data = [
        {
            'id': u.id,
            'username': u.username,
            'first_name': u.first_name,
            'last_name': u.last_name,
            'email': u.email,
            'rol_id': u.rol.id if u.rol else None,
            'rol': u.rol.nombre if u.rol else None,
            'is_active': u.is_active,
            'is_staff': u.is_staff,
            'is_superuser': u.is_superuser,
            'date_joined': u.date_joined,
            'last_login': u.last_login,
        }
        for u in users
    ]
    return Response(data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def auth_user_set_role(request, user_id):
    if not _is_admin(request.user):
        return Response({'detail': 'Solo administradores.'}, status=status.HTTP_403_FORBIDDEN)

    rol_id = request.data.get('rol_id')
    if not rol_id:
        return Response({'detail': 'rol_id es obligatorio.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        rol = Rol.objects.get(id=rol_id)
    except Rol.DoesNotExist:
        return Response({'detail': 'Rol no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    if rol.nombre == 'Cliente':
        rol.nombre = 'Vendedor'
        rol.save(update_fields=['nombre'])

    User = get_user_model()
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({'detail': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    user.rol = rol
    user.save(update_fields=['rol'])

    return Response({
        'id': user.id,
        'username': user.username,
        'rol_id': user.rol.id if user.rol else None,
        'rol': user.rol.nombre if user.rol else None,
        'mensaje': 'Rol actualizado correctamente.'
    })


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def auth_user_update(request, user_id):
    if not _is_admin(request.user):
        return Response({'detail': 'Solo administradores.'}, status=status.HTTP_403_FORBIDDEN)

    User = get_user_model()
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({'detail': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    payload = request.data

    if 'username' in payload:
        username = (payload.get('username') or '').strip()
        if not username:
            return Response({'detail': 'username no puede estar vacio.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.exclude(id=user.id).filter(username=username).exists():
            return Response({'detail': 'El nombre de usuario ya existe.'}, status=status.HTTP_400_BAD_REQUEST)
        user.username = username

    if 'first_name' in payload:
        user.first_name = (payload.get('first_name') or '').strip()

    if 'last_name' in payload:
        user.last_name = (payload.get('last_name') or '').strip()

    if 'email' in payload:
        user.email = (payload.get('email') or '').strip()

    if 'is_active' in payload:
        user.is_active = bool(payload.get('is_active'))

    if 'rol_id' in payload and payload.get('rol_id') is not None:
        try:
            rol = Rol.objects.get(id=payload.get('rol_id'))
        except Rol.DoesNotExist:
            return Response({'detail': 'Rol no encontrado.'}, status=status.HTTP_404_NOT_FOUND)
        if rol.nombre == 'Cliente':
            rol.nombre = 'Vendedor'
            rol.save(update_fields=['nombre'])
        user.rol = rol

    password = payload.get('password')
    if password:
        if len(password) < 6:
            return Response({'detail': 'La nueva contrasena debe tener al menos 6 caracteres.'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)

    user.save()

    return Response({
        'id': user.id,
        'username': user.username,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'rol_id': user.rol.id if user.rol else None,
        'rol': user.rol.nombre if user.rol else None,
        'is_active': user.is_active,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
        'date_joined': user.date_joined,
        'last_login': user.last_login,
        'mensaje': 'Usuario actualizado correctamente.'
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def carrito_detalle(request):
    if not _puede_usar_carrito(request.user):
        return Response({'detail': 'Solo usuarios compradores pueden usar carrito.'}, status=status.HTTP_403_FORBIDDEN)

    carrito, _ = Carrito.objects.get_or_create(usuario=request.user)
    serializer = CarritoSerializer(carrito)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def carrito_agregar_item(request):
    if not _puede_usar_carrito(request.user):
        return Response({'detail': 'Solo usuarios compradores pueden usar carrito.'}, status=status.HTTP_403_FORBIDDEN)

    producto_id = request.data.get('producto_id')
    cantidad = int(request.data.get('cantidad') or 1)

    if cantidad < 1:
        return Response({'detail': 'La cantidad debe ser mayor o igual a 1.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        producto = Producto.objects.get(id=producto_id, habilitado=True)
    except Producto.DoesNotExist:
        return Response({'detail': 'Producto no encontrado o no habilitado.'}, status=status.HTTP_404_NOT_FOUND)

    carrito, _ = Carrito.objects.get_or_create(usuario=request.user)
    item, created = CarritoItem.objects.get_or_create(
        carrito=carrito,
        producto=producto,
        defaults={'cantidad': cantidad},
    )

    if not created:
        item.cantidad += cantidad
        item.save(update_fields=['cantidad', 'actualizado_en'])

    serializer = CarritoSerializer(carrito)
    return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def carrito_actualizar_item(request, item_id):
    if not _puede_usar_carrito(request.user):
        return Response({'detail': 'Solo usuarios compradores pueden usar carrito.'}, status=status.HTTP_403_FORBIDDEN)

    carrito, _ = Carrito.objects.get_or_create(usuario=request.user)
    try:
        item = CarritoItem.objects.get(id=item_id, carrito=carrito)
    except CarritoItem.DoesNotExist:
        return Response({'detail': 'Item no encontrado en tu carrito.'}, status=status.HTTP_404_NOT_FOUND)

    cantidad = int(request.data.get('cantidad') or 1)
    if cantidad < 1:
        return Response({'detail': 'La cantidad debe ser mayor o igual a 1.'}, status=status.HTTP_400_BAD_REQUEST)

    item.cantidad = cantidad
    item.save(update_fields=['cantidad', 'actualizado_en'])

    serializer = CarritoSerializer(carrito)
    return Response(serializer.data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def carrito_eliminar_item(request, item_id):
    if not _puede_usar_carrito(request.user):
        return Response({'detail': 'Solo usuarios compradores pueden usar carrito.'}, status=status.HTTP_403_FORBIDDEN)

    carrito, _ = Carrito.objects.get_or_create(usuario=request.user)
    try:
        item = CarritoItem.objects.get(id=item_id, carrito=carrito)
    except CarritoItem.DoesNotExist:
        return Response({'detail': 'Item no encontrado en tu carrito.'}, status=status.HTTP_404_NOT_FOUND)

    item.delete()
    serializer = CarritoSerializer(carrito)
    return Response(serializer.data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def carrito_limpiar(request):
    if not _puede_usar_carrito(request.user):
        return Response({'detail': 'Solo usuarios compradores pueden usar carrito.'}, status=status.HTTP_403_FORBIDDEN)

    carrito, _ = Carrito.objects.get_or_create(usuario=request.user)
    carrito.items.all().delete()
    serializer = CarritoSerializer(carrito)
    return Response(serializer.data)
