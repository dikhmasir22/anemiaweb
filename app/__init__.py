from flask import Flask, url_for
from app.utils.site_settings import load_site_settings
from config import Config

# ===============================
# Base URL prefix untuk seluruh aplikasi
# ===============================
BASE_PREFIX = '/anemia-care'


def create_app():
    # Konfigurasi dasar Flask
    app = Flask(
        __name__,
        static_url_path=f'{BASE_PREFIX}/static',  # supaya static bisa diakses via /anemia-care/static
        static_folder='static',
        template_folder='templates'
    )
    app.secret_key = Config.SECRET_KEY
    app.config['APPLICATION_ROOT'] = BASE_PREFIX

    # ===============================
    # Helper fungsi prefix
    # ===============================
    def with_app_prefix(path: str | None = None) -> str:
        """Tambahkan BASE_PREFIX ke semua path (dipakai di template dan JS)."""
        prefix = BASE_PREFIX.rstrip('/')
        if not path:
            return f'{prefix}/' if prefix else '/'
        if not isinstance(path, str):
            return f'{prefix}/' if prefix else '/'
        if prefix and (path == prefix or path.startswith(prefix + '/')):
            return path
        if not path.startswith('/'):
            path = '/' + path
        if prefix:
            if path == '/':
                return f'{prefix}/'
            return f'{prefix}{path}'
        return path

    def build_media_url(path: str | None = None) -> str:
        """Konversi path media menjadi URL absolut yang bisa dipakai di template."""
        if not path:
            return ''
        if not isinstance(path, str):
            return ''
        trimmed = path.strip()
        if not trimmed:
            return ''
        if trimmed.startswith(('http://', 'https://')):
            return trimmed
        if trimmed.startswith('/'):
            return with_app_prefix(trimmed)
        return url_for('static', filename=trimmed)

    # Inject helper ke semua template
    @app.context_processor
    def inject_app_prefix():
        site_settings, _ = load_site_settings()
        return {
            'APP_PREFIX': BASE_PREFIX,
            'with_app_prefix': with_app_prefix,
            'build_media_url': build_media_url,
            'site_settings': site_settings,
        }

    # ===============================
    # Helper registrasi blueprint
    # ===============================
    def register_with_prefix(blueprint):
        """Register blueprint dengan prefix global /anemia-care"""
        app.register_blueprint(blueprint, url_prefix=BASE_PREFIX)

    # ===============================
    # Import & register semua blueprint
    # ===============================

    # --- Public routes ---
    from .routes.public.index import index
    from .routes.public.authentication import auth
    from .routes.artikel_public import artikel_public

    register_with_prefix(index)
    register_with_prefix(auth)
    register_with_prefix(artikel_public)

    # --- Admin & fitur internal ---
    from .routes.admin.dashboard import dashboard
    from .routes.admin.admin_perawat import manajemen
    from .routes.admin.landing import landing_admin
    from .routes.admin.branding import branding_admin
    from .routes.admin.pesan import pesan_admin
    from .routes.pasien import pasien
    from .routes.laporan import laporan
    from .routes.artikel_editor import artikel_editor
    from .routes.profile import profile

    register_with_prefix(dashboard)
    register_with_prefix(manajemen)
    register_with_prefix(landing_admin)
    register_with_prefix(pesan_admin)
    register_with_prefix(branding_admin)
    register_with_prefix(pasien)
    register_with_prefix(laporan)
    register_with_prefix(artikel_editor)
    register_with_prefix(profile)

    # ===============================
    # End of blueprint registration
    # ===============================

    # Pastikan route root diarahkan ke prefix utama
    @app.route('/')
    def root_redirect():
        from flask import redirect, url_for
        return redirect(with_app_prefix('/'))

    return app
