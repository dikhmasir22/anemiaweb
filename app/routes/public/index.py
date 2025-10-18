from datetime import datetime
import re

from flask import Blueprint, jsonify, render_template, request, url_for

from app.db.db import db


index = Blueprint('index', __name__)
contact_collection = db.kontak


def _build_image_url(path):
    if not path:
        return None
    if path.startswith(('http://', 'https://', '/')):
        return path
    return url_for('static', filename=path)


def _serialize_artikel(doc):
    if not doc:
        return None
    tanggal = doc.get('tanggal')
    tanggal_label = tanggal.strftime('%d %b %Y') if isinstance(tanggal, datetime) else '-'
    isi = doc.get('isi') or ''
    ringkasan = isi[:160] + ('...' if len(isi) > 160 else '')
    gambar = doc.get('gambar')
    return {
        'judul': doc.get('judul'),
        'slug': doc.get('slug'),
        'gambar': gambar,
        'gambar_url': _build_image_url(gambar),
        'tanggal': tanggal_label,
        'ringkasan': ringkasan,
    }


def _load_landing_content():
    document = db.landing.find_one({'_id': 'landing_primary'})
    if document:
        document.pop('_id', None)
    return document or {}


def _merge_landing_content(content):
    from app.utils.landing_content import merge_landing_content
    return merge_landing_content(content)


def _sanitize_text(value, max_length=5000):
    if not value:
        return ''
    return str(value).strip()[:max_length]


def _is_valid_email(email):
    if not email:
        return False
    pattern = r'^[^@\s]+@[^@\s]+\.[^@\s]+$'
    return re.match(pattern, email) is not None


@index.route('/', methods=['GET'])
def index_():
    articles = []
    for doc in db.artikel.find().sort('tanggal', -1).limit(3):
        serialized = _serialize_artikel(doc)
        if serialized:
            articles.append(serialized)

    landing = _merge_landing_content(_load_landing_content())

    return render_template('public/index.html', articles=articles, landing=landing)


@index.route('/kontak', methods=['POST'])
def kirim_kontak():
    payload = request.get_json(silent=True) or {}

    nama = _sanitize_text(payload.get('nama') or request.form.get('nama'), 120)
    email = _sanitize_text(payload.get('email') or request.form.get('email'), 160).lower()
    pesan = _sanitize_text(payload.get('pesan') or request.form.get('pesan'), 2000)

    if not all([nama, email, pesan]):
        return jsonify({'status': 'error', 'message': 'Nama, email, dan pesan wajib diisi.'}), 400

    if not _is_valid_email(email):
        return jsonify({'status': 'error', 'message': 'Alamat email tidak valid.'}), 400

    document = {
        'nama': nama,
        'email': email,
        'pesan': pesan,
        'dibaca': False,
        'created_at': datetime.utcnow(),
    }

    contact_collection.insert_one(document)

    return jsonify({'status': 'success', 'message': 'Terima kasih! Pesan Anda sudah kami terima.'})


