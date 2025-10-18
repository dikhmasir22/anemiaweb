from datetime import datetime

from bson import ObjectId
from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for
import bcrypt

from app.db.db import db

perawat_collection = db.perawat
instansi_collection = db.instansi
profile = Blueprint('profile', __name__)

PROFILE_FIELDS = (
    'nama',
    'no_hp',
    'instansi_nama',
    'instansi_alamat',
    'instansi_kontak',
    'instansi_catatan',
)


def _require_login():
    return session.get('user_id') is not None


def _current_user():
    user_id = session.get('user_id')
    if not user_id or not ObjectId.is_valid(user_id):
        return None
    return perawat_collection.find_one({'_id': ObjectId(user_id)})


def _serialize_user(doc):
    if not doc:
        return None
    instansi_nama = doc.get('instansi_nama', '')
    if (not instansi_nama) and doc.get('instansi_id'):
        instansi_id = doc.get('instansi_id')
        if isinstance(instansi_id, str) and ObjectId.is_valid(instansi_id):
            instansi_id = ObjectId(instansi_id)
        if isinstance(instansi_id, ObjectId):
            instansi_doc = instansi_collection.find_one({'_id': instansi_id})
            if instansi_doc:
                instansi_nama = instansi_doc.get('nama_instansi', instansi_nama)
                # Simpan kembali agar konsisten untuk akses berikutnya
                perawat_collection.update_one({'_id': doc['_id']}, {'$set': {'instansi_nama': instansi_nama}})
    return {
        'nama': doc.get('nama'),
        'email': doc.get('email'),
        'level': doc.get('level'),
        'no_hp': doc.get('no_hp', ''),
        'instansi_nama': instansi_nama,
        'instansi_alamat': doc.get('instansi_alamat', ''),
        'instansi_kontak': doc.get('instansi_kontak', ''),
        'instansi_catatan': doc.get('instansi_catatan', ''),
        'updated_at': doc.get('updated_at'),
    }


def _sanitize_payload(payload):
    clean = {}
    for field in PROFILE_FIELDS:
        value = payload.get(field)
        if value is None:
            continue
        if isinstance(value, str):
            clean[field] = value.strip()
        else:
            clean[field] = value
    return clean


@profile.route('/profil', methods=['GET'])
def halaman_profil():
    if not _require_login():
        return redirect(url_for('index.index_'))
    return render_template('admin/profile.html')


@profile.route('/profil/data', methods=['GET'])
def data_profil():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    user = _current_user()
    if not user:
        return jsonify({'status': 'error', 'message': 'Pengguna tidak ditemukan.'}), 404

    data = _serialize_user(user)
    if data and data.get('updated_at'):
        updated = data['updated_at']
        if isinstance(updated, datetime):
            data['updated_at'] = updated.isoformat()
    return jsonify({'status': 'success', 'data': data})


@profile.route('/profil', methods=['POST'])
def simpan_profil():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    user = _current_user()
    if not user:
        return jsonify({'status': 'error', 'message': 'Pengguna tidak ditemukan.'}), 404

    payload = request.get_json() or {}
    cleaned = _sanitize_payload(payload)
    if not cleaned:
        return jsonify({'status': 'error', 'message': 'Tidak ada data yang diubah.'}), 400

    cleaned['updated_at'] = datetime.utcnow()
    perawat_collection.update_one({'_id': user['_id']}, {'$set': cleaned})

    if 'nama' in cleaned:
        session['nama'] = cleaned['nama']

    updated_user = perawat_collection.find_one({'_id': user['_id']})
    data = _serialize_user(updated_user)
    if data and data.get('updated_at'):
        updated = data['updated_at']
        if isinstance(updated, datetime):
            data['updated_at'] = updated.isoformat()

    return jsonify({'status': 'success', 'message': 'Profil berhasil diperbarui.', 'data': data})


@profile.route('/profil/password', methods=['POST'])
def ganti_password():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    user = _current_user()
    if not user:
        return jsonify({'status': 'error', 'message': 'Pengguna tidak ditemukan.'}), 404

    payload = request.get_json() or {}
    old_password = (payload.get('old_password') or '').strip()
    new_password = (payload.get('new_password') or '').strip()
    confirm_password = (payload.get('confirm_password') or '').strip()

    if not old_password or not new_password or not confirm_password:
        return jsonify({'status': 'error', 'message': 'Semua field password wajib diisi.'}), 400

    if len(new_password) < 8:
        return jsonify({'status': 'error', 'message': 'Password baru minimal 8 karakter.'}), 400

    if new_password != confirm_password:
        return jsonify({'status': 'error', 'message': 'Konfirmasi password tidak sesuai.'}), 400

    stored_password = user.get('password')
    if stored_password is None:
        return jsonify({'status': 'error', 'message': 'Password pengguna tidak ditemukan.'}), 400

    if isinstance(stored_password, str):
        stored_password_bytes = stored_password.encode('utf-8')
    else:
        stored_password_bytes = bytes(stored_password)

    if not bcrypt.checkpw(old_password.encode('utf-8'), stored_password_bytes):
        return jsonify({'status': 'error', 'message': 'Password lama tidak sesuai.'}), 400

    if old_password == new_password:
        return jsonify({'status': 'error', 'message': 'Password baru tidak boleh sama dengan password lama.'}), 400

    hashed_password = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt())
    perawat_collection.update_one(
        {'_id': user['_id']},
        {'$set': {'password': hashed_password, 'updated_at': datetime.utcnow()}}
    )

    return jsonify({'status': 'success', 'message': 'Password berhasil diperbarui.'})
