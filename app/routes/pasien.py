from datetime import datetime
from bson import ObjectId
from flask import Blueprint, jsonify, redirect, render_template, request, session, url_for
from app.db.db import db


pasien_col = db.pasien
perawat_col = db.perawat

pasien = Blueprint('pasien', __name__)


def _require_login():
    return 'user_id' in session


def _is_superadmin():
    return session.get('level') == 'superadmin'


def _to_object_id(value):
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    return None


def _get_current_perawat():
    user_id = session.get('user_id')
    if not user_id:
        return None
    object_id = _to_object_id(user_id)
    if not object_id:
        return None
    return perawat_col.find_one({'_id': object_id})


def _get_current_instansi_id():
    cached = _to_object_id(session.get('instansi_id'))
    if cached:
        return cached

    perawat_doc = _get_current_perawat()
    if not perawat_doc:
        return None

    instansi_id = _to_object_id(perawat_doc.get('instansi_id'))
    if instansi_id:
        session['instansi_id'] = str(instansi_id)
        instansi_nama = perawat_doc.get('instansi_nama')
        if instansi_nama:
            session['instansi_nama'] = instansi_nama
        return instansi_id

    return None


def _get_current_instansi_name(perawat_doc=None):
    instansi_nama = session.get('instansi_nama')
    if instansi_nama:
        return instansi_nama

    perawat_doc = perawat_doc or _get_current_perawat()
    if perawat_doc:
        instansi_nama = perawat_doc.get('instansi_nama')
        if instansi_nama:
            session['instansi_nama'] = instansi_nama
            return instansi_nama

    return None


def _build_access_query(base_filter=None):
    if _is_superadmin():
        return base_filter or {}

    base_filter = base_filter or {}
    or_conditions = []

    user_id = session.get('user_id')
    if user_id:
        or_conditions.append({'created_by': user_id})

    instansi_id = _get_current_instansi_id()
    if instansi_id:
        or_conditions.append({'instansi_id': instansi_id})

    if not or_conditions:
        if base_filter:
            return {'$and': [base_filter, {'created_by': user_id}]}
        return {'created_by': user_id}

    access_filter = {'$or': or_conditions}
    if not base_filter:
        return access_filter

    return {'$and': [base_filter, access_filter]}


def _safe_int(value, default=0):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _safe_float(value, default=0.0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _derive_results(umur, hb, gravida):
    hasil_risiko = 'Risiko Tinggi' if umur >= 35 else 'Risiko Normal'
    hasil_anemia = 'Anemia' if hb < 11 else 'Tidak Anemia'

    if gravida >= 5:
        hasil_gravida = 'Grandemultigravida'
    elif gravida >= 2:
        hasil_gravida = 'Multigravida'
    else:
        hasil_gravida = 'Primigravida'

    return hasil_risiko, hasil_anemia, hasil_gravida


def _serialize_pasien(doc, owner_map=None):
    if not doc:
        return None

    created_at = doc.get('created_at')
    updated_at = doc.get('updated_at')

    owner_name = None
    created_by = doc.get('created_by')
    if owner_map is not None and created_by:
        owner_name = owner_map.get(str(created_by))

    return {
        '_id': str(doc['_id']),
        'nama_pasien': doc.get('nama_pasien'),
        'nik': doc.get('nik'),
        'umur': doc.get('umur'),
        'nama_suami': doc.get('nama_suami'),
        'alamat': doc.get('alamat'),
        'keluhan': doc.get('keluhan'),
        'hb': doc.get('hb'),
        'gravida': doc.get('gravida'),
        'partus': doc.get('partus'),
        'abortus': doc.get('abortus'),
        'hasil_risiko': doc.get('hasil_risiko'),
        'hasil_anemia': doc.get('hasil_anemia'),
        'hasil_gravida': doc.get('hasil_gravida'),
        'created_at': created_at.strftime('%d %b %Y') if isinstance(created_at, datetime) else created_at,
        'updated_at': updated_at.strftime('%d %b %Y') if isinstance(updated_at, datetime) else updated_at,
        'instansi_id': str(doc['instansi_id']) if doc.get('instansi_id') else None,
        'instansi_nama': doc.get('instansi_nama'),
        'created_by': created_by,
        'nama_perawat': owner_name,
    }


def _build_document(data, existing=None):
    nama_pasien = (data.get('nama_pasien') or '').strip()
    nik = (data.get('nik') or '').strip()
    umur = _safe_int(data.get('umur'))
    nama_suami = (data.get('nama_suami') or '').strip()
    alamat = (data.get('alamat') or '').strip()
    keluhan = (data.get('keluhan') or '').strip()
    hb = _safe_float(data.get('hb'))
    gravida = _safe_int(data.get('gravida'))
    partus = _safe_int(data.get('partus'))
    abortus = _safe_int(data.get('abortus'))

    if not nama_pasien:
        raise ValueError('Nama pasien wajib diisi.')

    hasil_risiko, hasil_anemia, hasil_gravida = _derive_results(umur, hb, gravida)

    instansi_id = None
    instansi_nama = None

    if existing:
        instansi_id = _to_object_id(existing.get('instansi_id'))
        instansi_nama = existing.get('instansi_nama')

    if _is_superadmin():
        raw_instansi_id = data.get('instansi_id')
        instansi_candidate = _to_object_id(raw_instansi_id) if raw_instansi_id else None
        if instansi_candidate:
            instansi_id = instansi_candidate
            instansi_nama = data.get('instansi_nama') or instansi_nama
    else:
        if instansi_id is None:
            instansi_id = _get_current_instansi_id()
        if instansi_nama is None and instansi_id is not None:
            instansi_nama = _get_current_instansi_name()

    if existing is None and not _is_superadmin() and instansi_id is None:
        raise ValueError('Instansi belum ditetapkan untuk akun Anda. Hubungi administrator.')

    document = {
        'nama_pasien': nama_pasien,
        'nik': nik or None,
        'umur': umur,
        'nama_suami': nama_suami,
        'alamat': alamat,
        'keluhan': keluhan,
        'hb': hb,
        'gravida': gravida,
        'partus': partus,
        'abortus': abortus,
        'hasil_risiko': hasil_risiko,
        'hasil_anemia': hasil_anemia,
        'hasil_gravida': hasil_gravida,
        'updated_at': datetime.utcnow(),
    }

    if instansi_id:
        document['instansi_id'] = instansi_id
    elif existing and existing.get('instansi_id'):
        document['instansi_id'] = _to_object_id(existing.get('instansi_id')) or existing.get('instansi_id')

    if instansi_nama:
        document['instansi_nama'] = instansi_nama
    elif existing and existing.get('instansi_nama'):
        document['instansi_nama'] = existing.get('instansi_nama')

    if existing is None:
        document['created_by'] = session.get('user_id')
        document['created_at'] = datetime.utcnow()

    return document


@pasien.route('/pengkajian', methods=['GET'])
def halaman_pasien():
    if not _require_login():
        return redirect(url_for('index.index_'))

    return render_template('admin/manajemen_pasien.html')


@pasien.route('/pasien/data', methods=['GET'])
def data_pasien():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    query = _build_access_query()
    docs = list(pasien_col.find(query).sort('created_at', -1))

    owner_map = None
    if _is_superadmin() and docs:
        owner_map = {}
        owner_ids = {str(doc.get('created_by')) for doc in docs if doc.get('created_by') and ObjectId.is_valid(str(doc.get('created_by')))}
        if owner_ids:
            object_ids = [ObjectId(oid) for oid in owner_ids]
            for owner in perawat_col.find({'_id': {'$in': object_ids}}):
                owner_map[str(owner['_id'])] = owner.get('nama')

    data = []
    for doc in docs:
        serialized = _serialize_pasien(doc, owner_map=owner_map)
        if serialized:
            data.append(serialized)

    return jsonify({'status': 'success', 'data': data})


@pasien.route('/pasien', methods=['POST'])
def tambah_pasien():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    try:
        payload = request.get_json() or {}
        document = _build_document(payload)
        result = pasien_col.insert_one(document)
        new_doc = pasien_col.find_one({'_id': result.inserted_id})
        return jsonify({'status': 'success', 'message': 'Data pasien berhasil ditambahkan.', 'data': _serialize_pasien(new_doc)})
    except ValueError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 400
    except Exception:  # pragma: no cover
        return jsonify({'status': 'error', 'message': 'Terjadi kesalahan saat menyimpan data.'}), 500


@pasien.route('/pasien/<string:pasien_id>', methods=['PUT'])
def ubah_pasien(pasien_id):
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    if not ObjectId.is_valid(pasien_id):
        return jsonify({'status': 'error', 'message': 'ID pasien tidak valid.'}), 400

    filter_query = _build_access_query({'_id': ObjectId(pasien_id)})
    existing = pasien_col.find_one(filter_query)
    if not existing:
        return jsonify({'status': 'error', 'message': 'Data pasien tidak ditemukan.'}), 404

    try:
        payload = request.get_json() or {}
        document = _build_document(payload, existing=existing)
        pasien_col.update_one({'_id': existing['_id']}, {'$set': document})
        updated = pasien_col.find_one({'_id': existing['_id']})
        return jsonify({'status': 'success', 'message': 'Data pasien berhasil diperbarui.', 'data': _serialize_pasien(updated)})
    except ValueError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 400
    except Exception:  # pragma: no cover
        return jsonify({'status': 'error', 'message': 'Terjadi kesalahan saat memperbarui data.'}), 500


@pasien.route('/pasien/<string:pasien_id>', methods=['DELETE'])
def hapus_pasien(pasien_id):
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    if not ObjectId.is_valid(pasien_id):
        return jsonify({'status': 'error', 'message': 'ID pasien tidak valid.'}), 400

    filter_query = _build_access_query({'_id': ObjectId(pasien_id)})
    result = pasien_col.delete_one(filter_query)
    if result.deleted_count == 0:
        return jsonify({'status': 'error', 'message': 'Data pasien tidak ditemukan.'}), 404

    return jsonify({'status': 'success', 'message': 'Data pasien berhasil dihapus.'})
