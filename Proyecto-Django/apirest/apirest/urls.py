"""
URL configuration for apirest project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from tienda.views import auth_me, auth_register, auth_users, auth_user_set_role, auth_user_update

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('tienda.urls')),

    # Endpoints JWT
    path('api/auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/auth/me/', auth_me, name='auth_me'),
    path('api/auth/register/', auth_register, name='auth_register'),
    path('api/auth/users/', auth_users, name='auth_users'),
    path('api/auth/users/<int:user_id>/role/', auth_user_set_role, name='auth_user_set_role'),
    path('api/auth/users/<int:user_id>/', auth_user_update, name='auth_user_update'),
]
