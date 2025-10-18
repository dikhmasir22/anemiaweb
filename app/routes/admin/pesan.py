from datetime import datetime

from bson import ObjectId
from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from app.db.db import db

pesan_admin = Blueprint('pesan_admin', __name__)
collection = db.kontak


def _require_superadmin():
    return session.get('level') == 'superadmin'


def _deny_response():
    return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403


def _serialize_message(doc):
    if not doc:
        return None

    created_at = doc.get('created_at')
    created_label = '-'
    if isinstance(created_at, datetime):
        created_label = created_at.strftime('%d %b %Y %H:%M')
        created_at = created_at.isoformat()
    elif created_at:
        created_label = str(created_at)

    return {
        '_id': str(doc['_id']),
        'nama': doc.get('nama', '-'),
        'email': doc.get('email', '-'),
        'pesan': doc.get('pesan', ''),
        'dibaca': bool(doc.get('dibaca', False)),
        'created_at': created_at,
        'created_label': created_label,
    }


@pesan_admin.route('/pesan_masuk', methods=['GET'])
def halaman_pesan():
    if not _require_superadmin():
        return redirect(url_for('dashboard.dashboard_'))
    return render_template('admin/pesan_masuk.html')


@pesan_admin.route('/pesan_masuk/data', methods=['GET'])
def data_pesan():
    if not _require_superadmin():
        return _deny_response()

    hasil = []
    for doc in collection.find().sort('created_at', -1):
        serialized = _serialize_message(doc)
        if serialized:
            hasil.append(serialized)

    unread = collection.count_documents({'dibaca': False})
    return jsonify({'status': 'success', 'data': hasil, 'meta': {'unread': unread}})


@pesan_admin.route('/pesan_masuk/<string:pesan_id>/baca', methods=['POST'])
def tandai_dibaca(pesan_id):
    if not _require_superadmin():
        return _deny_response()

    if not ObjectId.is_valid(pesan_id):
        return jsonify({'status': 'error', 'message': 'ID pesan tidak valid.'}), 400

    update = collection.update_one(
        {'_id': ObjectId(pesan_id)},
        {'$set': {'dibaca': True, 'dibaca_pada': datetime.utcnow()}}
    )

    if not update.matched_count:
        return jsonify({'status': 'error', 'message': 'Pesan tidak ditemukan.'}), 404

    return jsonify({'status': 'success', 'message': 'Pesan ditandai sebagai dibaca.'})


@pesan_admin.route('/pesan_masuk/<string:pesan_id>/hapus', methods=['DELETE'])
def hapus_pesan(pesan_id):
    if not _require_superadmin():
        return _deny_response()

    if not ObjectId.is_valid(pesan_id):
        return jsonify({'status': 'error', 'message': 'ID pesan tidak valid.'}), 400

    result = collection.delete_one({'_id': ObjectId(pesan_id)})
    if not result.deleted_count:
        return jsonify({'status': 'error', 'message': 'Pesan tidak ditemukan.'}), 404

    return jsonify({'status': 'success', 'message': 'Pesan berhasil dihapus.'})


@pesan_admin.route('/pesan_masuk/unread_count', methods=['GET'])
def hitung_belum_dibaca():
    if not _require_superadmin():
        return _deny_response()

    unread = collection.count_documents({'dibaca': False})
    return jsonify({'status': 'success', 'data': {'unread': unread}})
