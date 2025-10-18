from copy import deepcopy
DEFAULT_LANDING_CONTENT = {
    'hero_badge': 'Sistem Pemantauan Anemia Ibu Hamil',
    'hero_title': 'Pantau Kondisi Anemia Ibu Hamil Secara Digital',
    'hero_description': 'anemia-care membantu tenaga kesehatan memantau kadar Hb, mendeteksi risiko anemia, serta menghasilkan laporan terintegrasi secara otomatis dan akurat.',
    'hero_primary_text': 'Lihat Artikel Edukasi',
    'hero_primary_link': '#artikel',
    'hero_secondary_text': 'Pelajari Sistem',
    'hero_secondary_link': '#tentang',
    'hero_highlight_title': 'Pemantauan Real-time',
    'hero_highlight_description': 'Setiap data pemeriksaan langsung tersimpan dan dapat diakses kapan saja, lengkap dengan hasil analisis otomatis.',
    'hero_image': 'assets_public/img/health/staff-8.webp',

    'about_badge': 'Tentang Anemia',
    'about_title': 'Deteksi Dini, Intervensi Tepat',
    'about_description': 'Anemia pada ibu hamil dapat meningkatkan risiko komplikasi, gangguan pertumbuhan janin, hingga perdarahan saat persalinan. Pemantauan kadar Hb dan faktor risiko secara rutin sangat penting untuk memastikan kehamilan sehat.',
    'about_feature_1_title': 'Pencatatan Lengkap dan Cepat',
    'about_feature_1_description': 'Catat data ibu hamil, nilai Hb, gravida, partus, abortus, dan hasil pemeriksaan dalam satu sistem terintegrasi.',
    'about_image': 'assets_public/img/health/staff-6.webp',
    'about_feature_2_title': 'Laporan Otomatis',
    'about_feature_2_description': 'Hasilkan laporan harian hingga tahunan lengkap dengan grafik tren anemia dan status risiko pasien.',

    'stats_items': [
        {'title': 'Terintegrasi', 'description': 'Tersambung langsung dengan database digital'},
        {'title': 'Akurat', 'description': 'Analisis otomatis hasil pemeriksaan Hb'},
        {'title': 'Cepat', 'description': 'Input data hanya dalam hitungan detik'},
        {'title': 'Aman', 'description': 'Data tersimpan di server cloud yang terenkripsi'},
    ],

    'articles_badge': 'Artikel Edukasi',
    'articles_title': 'Edukasi Anemia Ibu Hamil',
    'articles_subtitle': 'Pelajari cara menjaga kadar Hb, asupan gizi, dan pencegahan anemia selama kehamilan.',

    'contact_badge': 'Hubungi Kami',
    'contact_title': 'Dukungan untuk Tenaga Kesehatan dan Klinik',
    'contact_description': 'Tim anemia-care siap membantu implementasi sistem pemantauan anemia di fasilitas kesehatan Anda, lengkap dengan pelatihan dan dukungan teknis.',
    'contact_phone': '+62 812-3456-7890',
    'contact_email': 'support@anemia-care.id',
    'contact_address': 'Jl. Sehat No. 12, Kota Kesehatan',

    'cta_title': 'Jadwalkan Demo',
    'cta_description': 'Tinggalkan kontak Anda, tim anemia-care akan menghubungi untuk demo sistem dan panduan penggunaan aplikasi.',
}

ALLOWED_LANDING_FIELDS = set(DEFAULT_LANDING_CONTENT.keys())


def merge_landing_content(data=None):
    merged = deepcopy(DEFAULT_LANDING_CONTENT)
    if not data:
        return merged

    for key, value in data.items():
        if key not in ALLOWED_LANDING_FIELDS:
            continue
        if key == 'stats_items':
            if isinstance(value, list) and value:
                cleaned = []
                for item in value:
                    if not isinstance(item, dict):
                        continue
                    title = item.get('title') or ''
                    description = item.get('description') or ''
                    cleaned.append({'title': title, 'description': description})
                if cleaned:
                    merged[key] = cleaned[:4]
        else:
            merged[key] = value
    return merged


def sanitize_landing_payload(payload):
    payload = payload or {}
    clean = {}
    for key in ALLOWED_LANDING_FIELDS:
        value = payload.get(key)
        if value is None:
            continue
        if key == 'stats_items':
            if not isinstance(value, list):
                continue
            cleaned = []
            for item in value:
                if not isinstance(item, dict):
                    continue
                title = (item.get('title') or '').strip()
                description = (item.get('description') or '').strip()
                cleaned.append({'title': title, 'description': description})
            if cleaned:
                clean[key] = cleaned[:4]
        elif isinstance(value, str):
            clean[key] = value.strip()
        else:
            clean[key] = value
    return clean