from __future__ import annotations

from copy import deepcopy
from datetime import datetime
from typing import Any, Dict, Tuple

from app.db.db import db

SITE_SETTINGS_COLLECTION = db.site_settings
DOCUMENT_ID = 'site_branding'

DEFAULT_SETTINGS: Dict[str, Any] = {
    'logo_mode': 'text',  # 'text' or 'image'
    'logo_text_primary': 'ANEMIA-',
    'logo_text_secondary': 'Care',
    'logo_image_url': '',
    'logo_image_alt': 'ANEMIA-Care',
    'footer_title': 'ANEMIA-Care',
    'footer_description': (
        'Anemia Electronic Monitoring and Information Application - Care System membantu tenaga kesehatan '
        'memonitor kondisi ibu hamil secara profesional dan penuh kepedulian.'
    ),
    'footer_social_facebook': '#',
    'footer_social_instagram': '#',
    'footer_social_youtube': '#',
    'footer_contact_address': 'Jl. Sehat No. 12, Kota Kesehatan',
    'footer_contact_email': 'support@anemia-care.id',
    'footer_contact_phone': '+62 812-3456-7890',
    'footer_support_title': 'Dukungan',
    'footer_support_description': (
        'Tim ANEMIA-Care siap membantu implementasi di puskesmas atau klinik. '
        'Hubungi kami untuk demo dan pelatihan.'
    ),
    'footer_support_button_text': 'Hubungi Tim',
    'footer_support_button_url': '#',
    'footer_copyright': '(c) 2025 ANEMIA-Care. Semua hak dilindungi.',
}


def _merge(settings: Dict[str, Any] | None) -> Dict[str, Any]:
    merged = deepcopy(DEFAULT_SETTINGS)
    if not settings:
        return merged
    for key, default_value in DEFAULT_SETTINGS.items():
        if key in settings and settings[key] not in (None, ''):
            value = settings[key]
            if isinstance(default_value, str):
                merged[key] = str(value)
            else:
                merged[key] = value
    return merged


def sanitize_site_settings(payload: Dict[str, Any]) -> Dict[str, Any]:
    cleaned: Dict[str, Any] = {}
    if not isinstance(payload, dict):
        return cleaned

    for key in DEFAULT_SETTINGS.keys():
        if key not in payload:
            continue
        value = payload[key]
        if isinstance(value, str):
            value = value.strip()
        cleaned[key] = value

    logo_mode = cleaned.get('logo_mode', DEFAULT_SETTINGS['logo_mode'])
    if logo_mode not in ('text', 'image'):
        cleaned['logo_mode'] = DEFAULT_SETTINGS['logo_mode']

    return cleaned


def load_site_settings() -> Tuple[Dict[str, Any], datetime | None]:
    document = SITE_SETTINGS_COLLECTION.find_one({'_id': DOCUMENT_ID})
    if not document:
        return _merge(None), None

    updated_at = document.get('updated_at')
    document.pop('_id', None)
    document.pop('updated_at', None)
    return _merge(document), updated_at if isinstance(updated_at, datetime) else None


def save_site_settings(settings: Dict[str, Any]) -> datetime:
    now = datetime.utcnow()
    SITE_SETTINGS_COLLECTION.update_one(
        {'_id': DOCUMENT_ID},
        {
            '$set': {
                **settings,
                'updated_at': now,
            }
        },
        upsert=True
    )
    return now
