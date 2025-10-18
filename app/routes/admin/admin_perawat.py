from datetime import datetime

from bson import ObjectId
from flask import Blueprint, jsonify, render_template, request
import bcrypt

from app.db.db import db

perawat = db.perawat
instansi = db.instansi

manajemen = Blueprint('manajemen', __name__)


def _serialize_perawat(doc):
    if not doc:
        return None

    instansi_id = doc.get('instansi_id')
    if isinstance(instansi_id, ObjectId):
        instansi_id = str(instansi_id)

    return {
        "_id": str(doc["_id"]),
        "nama": doc.get('nama'),
        "email": doc.get('email'),
        "tanggal": doc.get('tanggal_daftar', '-'),
        "instansi_id": instansi_id,
        "instansi_nama": doc.get('instansi_nama', '-'),
        "level": doc.get('level', 'perawat'),
    }


def _resolve_instansi_name(instansi_id, fallback_name=''):
    if not instansi_id or not ObjectId.is_valid(instansi_id):
        return fallback_name
    instansi_doc = instansi.find_one({"_id": ObjectId(instansi_id)})
    if not instansi_doc:
        return fallback_name
    return instansi_doc.get('nama_instansi', fallback_name)


@manajemen.route('/akun_perawat', methods=['GET'])
def akun_perawat():
    """Tampilkan halaman manajemen akun perawat."""
    return render_template('admin/manajemen_perawat.html')


@manajemen.route('/data_perawat', methods=['GET'])
def data_perawat():
    """Ambil semua data perawat berikut instansinya."""
    data = []
    for doc in perawat.find().sort('tanggal_daftar', -1):
        serialized = _serialize_perawat(doc)
        if serialized:
            data.append(serialized)
    return jsonify({"status": "success", "data": data})


@manajemen.route('/data_instansi', methods=['GET'])
def data_instansi():
    """Ambil daftar instansi untuk dropdown."""
    hasil = []
    for doc in instansi.find().sort('nama_instansi', 1):
        hasil.append({
            "_id": str(doc['_id']),
            "nama_instansi": doc.get('nama_instansi'),
            "tipe": doc.get('tipe', '-'),
        })
    return jsonify({"status": "success", "data": hasil})


@manajemen.route('/register', methods=['POST'])
def register_perawat():
    """
    Superadmin menambahkan perawat baru.
    Field wajib:
    - nama
    - email
    - password
    - instansi_id (opsional bila instansi_baru dipakai, tetapi server tetap butuh ID valid)
    - instansi_nama
    """
    data = request.get_json() or {}
    nama = (data.get('nama') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()
    instansi_id = (data.get('instansi_id') or '').strip()
    instansi_nama = (data.get('instansi_nama') or '').strip()

    if not all([nama, email, password, instansi_id]):
        return jsonify({"status": "error", "message": "Semua field wajib diisi."}), 400

    if not ObjectId.is_valid(instansi_id):
        return jsonify({"status": "error", "message": "Instansi tidak valid."}), 400

    if perawat.find_one({"email": email}):
        return jsonify({"status": "error", "message": "Email sudah terdaftar."}), 400

    if not instansi_nama:
        instansi_nama = _resolve_instansi_name(instansi_id)

    hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

    try:
        perawat.insert_one({
            "nama": nama,
            "email": email,
            "password": hashed_password,
            "level": "perawat",
            "instansi_id": ObjectId(instansi_id),
            "instansi_nama": instansi_nama,
            "tanggal_daftar": datetime.utcnow().strftime("%d/%m/%Y")
        })
        return jsonify({"status": "success", "message": f"Perawat {nama} berhasil ditambahkan."})
    except Exception as exc:  # pragma: no cover
        return jsonify({"status": "error", "message": str(exc)}), 500


@manajemen.route('/update_perawat/<string:perawat_id>', methods=['PUT'])
def update_perawat(perawat_id):
    """Perbarui data perawat (nama, email, password opsional, instansi)."""
    if not ObjectId.is_valid(perawat_id):
        return jsonify({"status": "error", "message": "ID perawat tidak valid."}), 400

    existing = perawat.find_one({"_id": ObjectId(perawat_id)})
    if not existing:
        return jsonify({"status": "error", "message": "Perawat tidak ditemukan."}), 404

    data = request.get_json() or {}
    nama = (data.get('nama') or '').strip()
    email = (data.get('email') or '').strip().lower()
    instansi_id = (data.get('instansi_id') or '').strip()
    instansi_nama = (data.get('instansi_nama') or '').strip()
    password = (data.get('password') or '').strip()

    if not nama or not email:
        return jsonify({"status": "error", "message": "Nama dan email wajib diisi."}), 400

    if instansi_id and not ObjectId.is_valid(instansi_id):
        return jsonify({"status": "error", "message": "Instansi tidak valid."}), 400

    # Cek email unik (boleh pakai email lama sendiri)
    email_owner = perawat.find_one({"email": email})
    if email_owner and str(email_owner['_id']) != perawat_id:
        return jsonify({"status": "error", "message": "Email sudah digunakan perawat lain."}), 400

    update_fields = {
        "nama": nama,
        "email": email,
        "updated_at": datetime.utcnow()
    }

    if instansi_id:
        update_fields["instansi_id"] = ObjectId(instansi_id)
        update_fields["instansi_nama"] = instansi_nama or _resolve_instansi_name(instansi_id, existing.get('instansi_nama', ''))
    else:
        update_fields["instansi_id"] = None
        update_fields["instansi_nama"] = ''

    if password:
        update_fields["password"] = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

    perawat.update_one({"_id": ObjectId(perawat_id)}, {"$set": update_fields})

    updated = perawat.find_one({"_id": ObjectId(perawat_id)})
    return jsonify({
        "status": "success",
        "message": "Data perawat berhasil diperbarui.",
        "data": _serialize_perawat(updated)
    })


@manajemen.route('/tambah_instansi', methods=['POST'])
def tambah_instansi():
    """Tambah instansi baru jika input teks diisi manual."""
    data = request.get_json() or {}
    nama_instansi = (data.get('nama_instansi') or '').strip()

    if not nama_instansi:
        return jsonify({"status": "error", "message": "Nama instansi wajib diisi."}), 400

    existing = instansi.find_one({"nama_instansi": {"$regex": f"^{nama_instansi}$", "$options": "i"}})
    if existing:
        return jsonify({
            "status": "exists",
            "message": "Instansi sudah ada.",
            "instansi_id": str(existing['_id']),
            "nama_instansi": existing['nama_instansi']
        })

    try:
        result = instansi.insert_one({
            "nama_instansi": nama_instansi,
            "tipe": "puskesmas",
            "tanggal_input": datetime.utcnow()
        })
        return jsonify({
            "status": "success",
            "message": f"Instansi {nama_instansi} berhasil ditambahkan.",
            "instansi_id": str(result.inserted_id),
            "nama_instansi": nama_instansi
        })
    except Exception as exc:  # pragma: no cover
        return jsonify({"status": "error", "message": str(exc)}), 500


@manajemen.route('/hapus_perawat/<string:perawat_id>', methods=['DELETE'])
def hapus_perawat(perawat_id):
    """Hapus data perawat berdasarkan ID."""
    if not ObjectId.is_valid(perawat_id):
        return jsonify({"status": "error", "message": "ID perawat tidak valid."}), 400

    result = perawat.delete_one({"_id": ObjectId(perawat_id)})
    if result.deleted_count:
        return jsonify({"status": "success", "message": "Data perawat berhasil dihapus."})
    return jsonify({"status": "error", "message": "Perawat tidak ditemukan."}), 404
