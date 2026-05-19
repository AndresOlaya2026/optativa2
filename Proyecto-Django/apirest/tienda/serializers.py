from rest_framework import serializers
from .models import Producto, Categoria, Rol, EstadoProducto, Carrito, CarritoItem

class ProductoSerializer(serializers.ModelSerializer):
    vendedor_id = serializers.IntegerField(source='vendedor.id', read_only=True)
    vendedor_username = serializers.CharField(source='vendedor.username', read_only=True)

    class Meta:
        model = Producto
        fields = '__all__'

    def create(self, validated_data):
        request = self.context.get('request')
        user = getattr(request, 'user', None)

        if user and user.is_authenticated and getattr(user, 'rol', None):
            rol = (user.rol.nombre or '').strip().lower()
            if rol in ('vendedor', 'cliente') and not validated_data.get('vendedor'):
                validated_data['vendedor'] = user

        return super().create(validated_data)


class CategoriaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categoria
        fields = '__all__'


class RolSerializer(serializers.ModelSerializer):
    class Meta:
        model = Rol
        fields = '__all__'


class EstadoProductoSerializer(serializers.ModelSerializer):
    class Meta:
        model = EstadoProducto
        fields = '__all__'


class CarritoItemSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)
    producto_precio = serializers.IntegerField(source='producto.precio', read_only=True)
    producto_imagen_url = serializers.CharField(source='producto.imagen_url', read_only=True)

    class Meta:
        model = CarritoItem
        fields = ('id', 'producto', 'producto_nombre', 'producto_precio', 'producto_imagen_url', 'cantidad')


class CarritoSerializer(serializers.ModelSerializer):
    items = CarritoItemSerializer(many=True, read_only=True)
    total = serializers.SerializerMethodField()

    class Meta:
        model = Carrito
        fields = ('id', 'usuario', 'items', 'total', 'creado_en', 'actualizado_en')

    def get_total(self, obj):
        return sum((item.producto.precio or 0) * item.cantidad for item in obj.items.select_related('producto').all())