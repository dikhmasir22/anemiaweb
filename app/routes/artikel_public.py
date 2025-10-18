from datetime import datetime

from flask import Blueprint, abort, render_template, url_for
from app.db.db import db


artikel_col = db.artikel

artikel_public = Blueprint('artikel_public', __name__)


def _build_image_url(path):
    if not path:
        return None
    if path.startswith('http://') or path.startswith('https://') or path.startswith('/'):
        return path
    return url_for('static', filename=path)


def _serialize_for_public(doc):
    if not doc:
        return None

    tanggal = doc.get('tanggal')
    tanggal_label = tanggal.strftime('%d %b %Y') if isinstance(tanggal, datetime) else '-'
    isi = doc.get('isi') or ''
    ringkasan = isi[:200] + ('…' if len(isi) > 200 else '')
    gambar_path = doc.get('gambar')

    return {
        'judul': doc.get('judul'),
        'slug': doc.get('slug'),
        'isi': isi,
        'gambar': gambar_path,
        'gambar_url': _build_image_url(gambar_path),
        'tanggal': tanggal_label,
        'ringkasan': ringkasan,
        'id': str(doc['_id']),
    }


@artikel_public.route('/artikel', methods=['GET'])
def daftar_artikel():
    articles = [_serialize_for_public(doc) for doc in artikel_col.find().sort('tanggal', -1)]
    articles = [a for a in articles if a]
    return render_template('public/artikel.html', articles=articles)


@artikel_public.route('/artikel/<slug>', methods=['GET'])
def detail_artikel(slug):
    doc = artikel_col.find_one({'slug': slug})
    if not doc:
        abort(404)

    artikel = _serialize_for_public(doc)
    lainnya = []
    for item in artikel_col.find({'_id': {'$ne': doc['_id']}}).sort('tanggal', -1).limit(3):
        serialized = _serialize_for_public(item)
        if serialized:
            lainnya.append(serialized)

    return render_template('public/artikel_detail.html', artikel=artikel, lainnya=lainnya)
