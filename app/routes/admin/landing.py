from datetime import datetime

from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from app.db.db import db
from app.utils.landing_content import merge_landing_content, sanitize_landing_payload

landing_collection = db.landing
landing_admin = Blueprint('landing_admin', __name__)
DOCUMENT_ID = 'landing_primary'


def _require_superadmin():
    return session.get('level') == 'superadmin'


def _deny_response():
    return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403


def _load_content():
    document = landing_collection.find_one({'_id': DOCUMENT_ID})
    if not document:
        return merge_landing_content(), None

    updated_at = document.get('updated_at')
    document.pop('_id', None)
    document.pop('updated_at', None)
    return merge_landing_content(document), updated_at


@landing_admin.route('/konten_landing', methods=['GET'])
def halaman_landing():
    if not _require_superadmin():
        return redirect(url_for('dashboard.dashboard_'))
    return render_template('admin/landing_content.html')


@landing_admin.route('/konten_landing/data', methods=['GET'])
def data_landing():
    if not _require_superadmin():
        return _deny_response()

    content, updated_at = _load_content()
    payload = {'content': content}
    if updated_at:
        if isinstance(updated_at, datetime):
            payload['updated_at'] = updated_at.isoformat()
        else:
            payload['updated_at'] = str(updated_at)
    return jsonify({'status': 'success', 'data': payload})


@landing_admin.route('/konten_landing', methods=['POST'])
def simpan_landing():
    if not _require_superadmin():
        return _deny_response()

    payload = request.get_json() or {}
    cleaned = sanitize_landing_payload(payload)
    merged = merge_landing_content(cleaned)
    now = datetime.utcnow()

    landing_collection.update_one(
        {'_id': DOCUMENT_ID},
        {
            '$set': {
                **merged,
                'updated_at': now,
            }
        },
        upsert=True,
    )

    return jsonify({
        'status': 'success',
        'message': 'Konten landing page berhasil disimpan.',
        'data': {
            'content': merged,
            'updated_at': now.isoformat(),
        }
    })
