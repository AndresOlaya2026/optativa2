import requests
from django.conf import settings
from django.core.exceptions import ValidationError

def subir_imagen_a_imgbb(imagen_file):
    api_key = getattr(settings, 'IMGBB_API_KEY', None)
    if not api_key:
        raise ValidationError("No se encontró IMGBB_API_KEY en settings")

    url = "https://api.imgbb.com/1/upload"
    payload = {'key': api_key, 'expiration': 0}
    files = {'image': (imagen_file.name, imagen_file, imagen_file.content_type)}

    try:
        response = requests.post(url, data=payload, files=files, timeout=30)
        response.raise_for_status()
        data = response.json()
        if data.get('success'):
            return data['data']['url']
        else:
            raise ValidationError(f"Error en ImgBB: {data.get('error', {}).get('message')}")
    except Exception as e:
        raise ValidationError(f"No se pudo subir la imagen: {str(e)}")