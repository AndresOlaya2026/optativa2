from rest_framework.permissions import BasePermission, SAFE_METHODS

class EsAdmin(BasePermission):

    def has_permission(self, request, view):
        
        # Permitir solo lectura (GET, HEAD, OPTIONS) a cualquiera autenticado
        if request.method in SAFE_METHODS:
            return True
        
        # Para métodos de escritura: solo administradores
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, 'rol', None)
            and getattr(user.rol, 'nombre', '') == 'Administrador'
        )