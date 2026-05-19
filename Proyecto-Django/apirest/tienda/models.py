from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from .utils import subir_imagen_a_imgbb

# TABLA: rol
class Rol(models.Model):
    nombre = models.CharField(max_length=15, unique=True)

    def __str__(self):
        return self.nombre


# TABLA: categoria
class Categoria(models.Model):
    nombre = models.CharField(max_length=50, unique=True)

    def __str__(self):
        return self.nombre


# TABLA: estado_producto
class EstadoProducto(models.Model):
    nombre = models.CharField(max_length=15, unique=True)

    def __str__(self):
        return self.nombre


# TABLA: usuario
class Usuario(AbstractUser):
    rol = models.ForeignKey(Rol, on_delete=models.PROTECT, null=True)

    def __str__(self):
        return self.username


# TABLA: producto
class Producto(models.Model):
    nombre = models.CharField(max_length=20)
    descripcion = models.TextField(blank=True, null=True)
    
    imagen = models.ImageField(upload_to='temp_productos/', blank=True, null=True)
    imagen_url = models.URLField(max_length=500, blank=True, null=True)

    precio = models.BigIntegerField()
    categoria = models.ForeignKey('Categoria', on_delete=models.PROTECT)
    estado = models.ForeignKey('EstadoProducto', on_delete=models.PROTECT)
    vendedor = models.ForeignKey('Usuario', on_delete=models.SET_NULL, null=True, blank=True, related_name='productos_publicados')
    habilitado = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        if self.imagen and not self.imagen_url:
            from .utils import subir_imagen_a_imgbb   # import LOCAL dentro del método
            url = subir_imagen_a_imgbb(self.imagen)
            self.imagen_url = url
            self.imagen = None  # limpiamos

        super().save(*args, **kwargs)

    def __str__(self):
        return self.nombre


class Carrito(models.Model):
    usuario = models.OneToOneField('Usuario', on_delete=models.CASCADE, related_name='carrito')
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Carrito de {self.usuario.username}"


class CarritoItem(models.Model):
    carrito = models.ForeignKey('Carrito', on_delete=models.CASCADE, related_name='items')
    producto = models.ForeignKey('Producto', on_delete=models.PROTECT)
    cantidad = models.PositiveIntegerField(default=1)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('carrito', 'producto')

    def clean(self):
        if self.cantidad < 1:
            raise ValidationError('La cantidad debe ser al menos 1.')

    def __str__(self):
        return f"{self.producto.nombre} x{self.cantidad}"