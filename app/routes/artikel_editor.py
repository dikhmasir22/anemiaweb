from datetime import datetime

from bson import ObjectId
from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for

from app.db.db import db

artikel_col = db.artikel

artikel_editor = Blueprint('artikel_editor', __name__)


def _require_superadmin():
    return session.get('level') == 'superadmin' and session.get('user_id') is not None


def _ensure_access():
    if not _require_superadmin():
        return False
    return True


def _build_image_url(path: str) -> str:
    if not path:
        return ''
    if path.startswith('http://') or path.startswith('https://') or path.startswith('/'):
        return path
    return url_for('static', filename=path)


def _serialize(doc):
    if not doc:
        return None
    tanggal = doc.get('tanggal')
    gambar_path = doc.get('gambar')
    return {
        '_id': str(doc['_id']),
        'judul': doc.get('judul'),
        'slug': doc.get('slug'),
        'isi': doc.get('isi'),
        'gambar': gambar_path,
        'gambar_url': _build_image_url(gambar_path),
        'tanggal': tanggal.strftime('%Y-%m-%d') if isinstance(tanggal, datetime) else tanggal,
        'tanggal_label': tanggal.strftime('%d %b %Y') if isinstance(tanggal, datetime) else '-',
        'ringkasan': (doc.get('isi') or '')[:160],
    }


def _sanitize_field(value):
    return value.strip() if isinstance(value, str) else value


def _validate_unique_slug(slug, exclude_id=None):
    query = {'slug': slug}
    if exclude_id and ObjectId.is_valid(exclude_id):
        query['_id'] = {'$ne': ObjectId(exclude_id)}
    exists = artikel_col.find_one(query)
    if exists:
        raise ValueError('Slug artikel sudah digunakan, gunakan slug lain.')


def _prepare_document(payload, existing_id=None):
    judul = _sanitize_field(payload.get('judul') or '')
    slug = _sanitize_field(payload.get('slug') or '')
    isi = _sanitize_field(payload.get('isi') or '')
    gambar = _sanitize_field(payload.get('gambar') or '')
    tanggal = _sanitize_field(payload.get('tanggal') or '')

    if not judul or not isi:
        raise ValueError('Judul dan isi artikel wajib diisi.')

    slug = slug.lower() or judul.lower()
    slug = ''.join(ch if ch.isalnum() or ch in {'-', ' '} else ' ' for ch in slug)
    slug = '-'.join(filter(None, slug.split()))
    if not slug:
        slug = f"artikel-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"

    _validate_unique_slug(slug, exclude_id=existing_id)

    try:
        tanggal_obj = datetime.strptime(tanggal, '%Y-%m-%d') if tanggal else datetime.utcnow()
    except ValueError:
        tanggal_obj = datetime.utcnow()

    document = {
        'judul': judul,
        'slug': slug,
        'isi': isi,
        'gambar': gambar,
        'tanggal': tanggal_obj,
        'updated_at': datetime.utcnow(),
    }

    if existing_id is None:
        document['created_by'] = session.get('user_id')
        document['created_at'] = datetime.utcnow()

    return document


@artikel_editor.route('/admin/artikel', methods=['GET'])
def halaman_artikel():
    if not _ensure_access():
        return redirect(url_for('dashboard.dashboard_'))
    return render_template('admin/artikel_editor.html')


@artikel_editor.route('/admin/artikel/data', methods=['GET'])
def data_artikel():
    if not _ensure_access():
        return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403

    articles = []
    for doc in artikel_col.find().sort('tanggal', -1):
        serialized = _serialize(doc)
        if serialized:
            articles.append(serialized)
    return jsonify({'status': 'success', 'data': articles})


@artikel_editor.route('/admin/artikel', methods=['POST'])
def tambah_artikel():
    if not _ensure_access():
        return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403

    try:
        payload = request.get_json() or {}
        document = _prepare_document(payload)
        result = artikel_col.insert_one(document)
        new_doc = artikel_col.find_one({'_id': result.inserted_id})
        return jsonify({'status': 'success', 'message': 'Artikel berhasil ditambahkan.', 'data': _serialize(new_doc)})
    except ValueError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 400
    except Exception:
        return jsonify({'status': 'error', 'message': 'Terjadi kesalahan saat menyimpan artikel.'}), 500


@artikel_editor.route('/admin/artikel/<string:artikel_id>', methods=['PUT'])
def ubah_artikel(artikel_id):
    if not _ensure_access():
        return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403

    if not ObjectId.is_valid(artikel_id):
        return jsonify({'status': 'error', 'message': 'ID artikel tidak valid.'}), 400

    if not artikel_col.find_one({'_id': ObjectId(artikel_id)}):
        return jsonify({'status': 'error', 'message': 'Artikel tidak ditemukan.'}), 404

    try:
        payload = request.get_json() or {}
        document = _prepare_document(payload, existing_id=artikel_id)
        artikel_col.update_one({'_id': ObjectId(artikel_id)}, {'$set': document})
        updated = artikel_col.find_one({'_id': ObjectId(artikel_id)})
        return jsonify({'status': 'success', 'message': 'Artikel berhasil diperbarui.', 'data': _serialize(updated)})
    except ValueError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 400
    except Exception:
        return jsonify({'status': 'error', 'message': 'Terjadi kesalahan saat memperbarui artikel.'}), 500


@artikel_editor.route('/admin/artikel/<string:artikel_id>', methods=['DELETE'])
def hapus_artikel(artikel_id):
    if not _ensure_access():
        return jsonify({'status': 'error', 'message': 'Akses ditolak.'}), 403

    if not ObjectId.is_valid(artikel_id):
        return jsonify({'status': 'error', 'message': 'ID artikel tidak valid.'}), 400

    result = artikel_col.delete_one({'_id': ObjectId(artikel_id)})
    if result.deleted_count == 0:
        return jsonify({'status': 'error', 'message': 'Artikel tidak ditemukan.'}), 404

    return jsonify({'status': 'success', 'message': 'Artikel berhasil dihapus.'})
