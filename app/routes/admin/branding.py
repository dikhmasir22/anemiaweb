from datetime import datetime

from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from app.utils.site_settings import load_site_settings, sanitize_site_settings, save_site_settings

branding_admin = Blueprint('branding_admin', __name__)


def _require_superadmin() -> bool:
    return session.get('level') == 'superadmin'


def _deny_response():
    return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403


@branding_admin.route('/branding', methods=['GET'])
def halaman_branding():
    if not _require_superadmin():
        return redirect(url_for('dashboard.dashboard_'))
    return render_template('admin/branding.html')


@branding_admin.route('/branding/data', methods=['GET'])
def data_branding():
    if not _require_superadmin():
        return _deny_response()

    settings, updated_at = load_site_settings()
    payload = {'settings': settings}
    if isinstance(updated_at, datetime):
        payload['updated_at'] = updated_at.isoformat()
    return jsonify({'status': 'success', 'data': payload})


@branding_admin.route('/branding', methods=['POST'])
def simpan_branding():
    if not _require_superadmin():
        return _deny_response()

    payload = request.get_json() or {}
    cleaned = sanitize_site_settings(payload)

    current_settings, _ = load_site_settings()
    current_settings.update(cleaned)

    saved_at = save_site_settings(current_settings)

    return jsonify({
        'status': 'success',
        'message': 'Pengaturan branding berhasil disimpan.',
        'data': {
            'settings': current_settings,
            'updated_at': saved_at.isoformat(),
        }
    })
