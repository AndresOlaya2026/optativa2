from django.db import migrations, models
import django.db.models.deletion


def rename_cliente_to_vendedor(apps, schema_editor):
    Rol = apps.get_model('tienda', 'Rol')
    try:
        rol_cliente = Rol.objects.get(nombre='Cliente')
        rol_cliente.nombre = 'Vendedor'
        rol_cliente.save(update_fields=['nombre'])
    except Rol.DoesNotExist:
        Rol.objects.get_or_create(nombre='Vendedor')


def reverse_rename_vendedor_to_cliente(apps, schema_editor):
    Rol = apps.get_model('tienda', 'Rol')
    try:
        rol_vendedor = Rol.objects.get(nombre='Vendedor')
        rol_vendedor.nombre = 'Cliente'
        rol_vendedor.save(update_fields=['nombre'])
    except Rol.DoesNotExist:
        pass


class Migration(migrations.Migration):

    dependencies = [
        ('tienda', '0003_alter_categoria_nombre'),
    ]

    operations = [
        migrations.AddField(
            model_name='producto',
            name='vendedor',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='productos_publicados', to='tienda.usuario'),
        ),
        migrations.CreateModel(
            name='Carrito',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('creado_en', models.DateTimeField(auto_now_add=True)),
                ('actualizado_en', models.DateTimeField(auto_now=True)),
                ('usuario', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='carrito', to='tienda.usuario')),
            ],
        ),
        migrations.CreateModel(
            name='CarritoItem',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('cantidad', models.PositiveIntegerField(default=1)),
                ('creado_en', models.DateTimeField(auto_now_add=True)),
                ('actualizado_en', models.DateTimeField(auto_now=True)),
                ('carrito', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='items', to='tienda.carrito')),
                ('producto', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to='tienda.producto')),
            ],
            options={
                'unique_together': {('carrito', 'producto')},
            },
        ),
        migrations.RunPython(rename_cliente_to_vendedor, reverse_rename_vendedor_to_cliente),
    ]
