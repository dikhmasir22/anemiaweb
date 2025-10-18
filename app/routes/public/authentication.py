from flask import Blueprint, request, jsonify, session, redirect, url_for
from app.db.db import db
import bcrypt

auth = Blueprint('auth', __name__)


@auth.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    nama = data.get('nama')
    email = data.get('email', '').lower()
    password = data.get('password')

    if not nama or not email or not password:
        return jsonify({"status": "error", "message": "Semua field wajib diisi."})

    # Cek email sudah ada
    if db.perawat.find_one({"email": email}):
        return jsonify({"status": "error", "message": "Email sudah terdaftar."})

    # Hash password pakai bcrypt biasa
    hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())

    # Simpan data ke MongoDB
    db.perawat.insert_one({
        "nama": nama,
        "email": email,
        "password": hashed_pw,
        "level": "perawat"
    })

    return jsonify({"status": "success", "message": "Pendaftaran berhasil, silakan login."})


@auth.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email', '').lower()
    password = data.get('password')

    if not email or not password:
        return jsonify({"status": "error", "message": "Email dan kata sandi wajib diisi."})

    user = db.perawat.find_one({"email": email})
    if not user:
        return jsonify({"status": "error", "message": "Email tidak ditemukan."})

    # Verifikasi password pakai bcrypt
    if bcrypt.checkpw(password.encode('utf-8'), user['password']):
        session['user_id'] = str(user['_id'])
        session['nama'] = user['nama']
        session['level'] = user.get('level')
        instansi_id = user.get('instansi_id')
        if instansi_id:
            session['instansi_id'] = str(instansi_id)
        else:
            session.pop('instansi_id', None)
        instansi_nama = user.get('instansi_nama')
        if instansi_nama:
            session['instansi_nama'] = instansi_nama
        else:
            session.pop('instansi_nama', None)
        return jsonify({"status": "success", "message": "Login berhasil."})
    else:
        return jsonify({"status": "error", "message": "Kata sandi salah."})


@auth.route('/logout', methods=['GET'])
def logout():
    session.clear()
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest' or (request.accept_mimetypes.accept_json and not request.accept_mimetypes.accept_html):
        return jsonify({"status": "success", "message": "Berhasil logout."})
    return redirect(url_for('index.index_'))
