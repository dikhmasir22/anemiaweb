from datetime import datetime, timedelta
from flask import Blueprint, jsonify, redirect, render_template, session, url_for
from app.db.db import db


dashboard = Blueprint('dashboard', __name__)


def _require_login():
    return 'user_id' in session


def _pasien_filter():
    if session.get('level') == 'perawat':
        return {'created_by': session.get('user_id')}
    return {}


def _build_stats():
    pasien_col = db.pasien
    match_filter = _pasien_filter()

    total_pasien = pasien_col.count_documents(match_filter)
    total_anemia = pasien_col.count_documents({**match_filter, 'hasil_anemia': 'Anemia'})
    total_non_anemia = max(total_pasien - total_anemia, 0)

    total_perawat = None
    if session.get('level') == 'superadmin':
        total_perawat = db.perawat.count_documents({})

    return {
        'total_pasien': total_pasien,
        'total_anemia': total_anemia,
        'total_non_anemia': total_non_anemia,
        'total_perawat': total_perawat,
    }


def _build_trend(weeks=6):
    pasien_col = db.pasien
    match_filter = _pasien_filter()

    today = datetime.utcnow().date()
    start_of_week = today - timedelta(days=today.weekday())

    labels = []
    total_counts = []
    anemia_counts = []

    for offset in range(weeks - 1, -1, -1):
        week_start = start_of_week - timedelta(weeks=offset)
        start_dt = datetime.combine(week_start, datetime.min.time())
        end_dt = start_dt + timedelta(days=7)

        criteria = {**match_filter, 'created_at': {'$gte': start_dt, '$lt': end_dt}}

        total_week = pasien_col.count_documents(criteria)
        anemia_week = pasien_col.count_documents({**criteria, 'hasil_anemia': 'Anemia'})

        labels.append(week_start.strftime('%d %b'))
        total_counts.append(total_week)
        anemia_counts.append(anemia_week)

    return {
        'labels': labels,
        'total': total_counts,
        'anemia': anemia_counts,
    }


def _build_payload():
    return {
        'stats': _build_stats(),
        'trend': _build_trend(),
        'user': {
            'nama': session.get('nama'),
            'level': session.get('level'),
        },
    }


@dashboard.route('/dashboard', methods=['GET'])
def dashboard_():
    if not _require_login():
        return redirect(url_for('index.index_'))

    payload = _build_payload()
    return render_template('admin/index.html', dashboard_data=payload)


@dashboard.route('/dashboard/data', methods=['GET'])
def dashboard_data():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    return jsonify({'status': 'success', 'data': _build_payload()})
