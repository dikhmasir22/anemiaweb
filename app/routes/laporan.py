from collections import defaultdict
from datetime import datetime, timedelta
from io import BytesIO
from zoneinfo import ZoneInfo

from bson import ObjectId
from flask import Blueprint, jsonify, redirect, render_template, request, send_file, session, url_for

from app.db.db import db


pasien_col = db.pasien
perawat_col = db.perawat
instansi_col = db.instansi

laporan = Blueprint('laporan', __name__)

LOCAL_TZ = ZoneInfo('Asia/Jakarta')
UTC_TZ = ZoneInfo('UTC')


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


def _stringify_object_id(value):
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, str) and ObjectId.is_valid(value):
        return str(ObjectId(value))
    return None


def _to_local_datetime(value, assume_local=False):
    if not isinstance(value, datetime):
        return None

    if value.tzinfo is None:
        if assume_local:
            value = value.replace(tzinfo=LOCAL_TZ)
        else:
            value = value.replace(tzinfo=UTC_TZ)
    else:
        value = value.astimezone(UTC_TZ)

    return value.astimezone(LOCAL_TZ)


def _to_utc_naive(value):
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is None:
        return value
    return value.astimezone(UTC_TZ).replace(tzinfo=None)


def _parse_instansi_args(args):
    if not _is_superadmin():
        return []

    raw_values = []
    if hasattr(args, 'getlist'):
        for key in ('instansi[]', 'instansi'):
            raw_values.extend(args.getlist(key))

    instansi_ids = []
    seen = set()
    for raw in raw_values:
        oid = _to_object_id(raw)
        if oid and oid not in seen:
            instansi_ids.append(oid)
            seen.add(oid)
    return instansi_ids


def _filter_by_user(instansi_ids=None):
    if _is_superadmin():
        query = {}
        if instansi_ids:
            query['instansi_id'] = {'$in': instansi_ids}
        return query

    return {'created_by': session.get('user_id')}


def _parse_range(jenis, args):
    now_local = datetime.now(tz=LOCAL_TZ)

    if jenis == 'harian':
        date_str = args.get('tanggal')
        base_date = datetime.strptime(date_str, '%Y-%m-%d').date() if date_str else now_local.date()
        start = datetime.combine(base_date, datetime.min.time(), tzinfo=LOCAL_TZ)
        end = start + timedelta(days=1)
    elif jenis == 'mingguan':
        week_str = args.get('minggu')
        if week_str:
            try:
                year, week = week_str.split('-W')
                base_date = datetime.strptime(f'{year}-W{week}-1', '%G-W%V-%u')
            except ValueError:
                base_date = now_local
        else:
            base_date = now_local
        start_date = base_date.date() - timedelta(days=base_date.weekday())
        start = datetime.combine(start_date, datetime.min.time(), tzinfo=LOCAL_TZ)
        end = start + timedelta(days=7)
    elif jenis == 'bulanan':
        month_str = args.get('bulan')
        if month_str:
            try:
                base_date = datetime.strptime(month_str, '%Y-%m')
            except ValueError:
                base_date = now_local
        else:
            base_date = now_local
        start = datetime(base_date.year, base_date.month, 1, tzinfo=LOCAL_TZ)
        if base_date.month == 12:
            end = datetime(base_date.year + 1, 1, 1, tzinfo=LOCAL_TZ)
        else:
            end = datetime(base_date.year, base_date.month + 1, 1, tzinfo=LOCAL_TZ)
    elif jenis == 'tahunan':
        year_str = args.get('tahun')
        try:
            year = int(year_str) if year_str else now_local.year
        except ValueError:
            year = now_local.year
        start = datetime(year, 1, 1, tzinfo=LOCAL_TZ)
        end = datetime(year + 1, 1, 1, tzinfo=LOCAL_TZ)
    else:
        start = datetime.combine(now_local.date(), datetime.min.time(), tzinfo=LOCAL_TZ)
        end = start + timedelta(days=7)

    return start, end


def _build_owner_map(docs):
    if not _is_superadmin() or not docs:
        return {}

    owner_ids = []
    seen = set()
    for doc in docs:
        oid = _to_object_id(doc.get('created_by'))
        if oid and oid not in seen:
            owner_ids.append(oid)
            seen.add(oid)

    if not owner_ids:
        return {}

    owner_map = {}
    for owner in perawat_col.find({'_id': {'$in': owner_ids}}):
        owner_map[str(owner['_id'])] = owner.get('nama')
    return owner_map


def _build_instansi_map(docs, selected_ids=None):
    selected_ids = selected_ids or []
    instansi_ids = []
    seen = set()

    for doc in docs:
        oid = _to_object_id(doc.get('instansi_id'))
        if oid and oid not in seen:
            instansi_ids.append(oid)
            seen.add(oid)

    for oid in selected_ids:
        if oid and oid not in seen:
            instansi_ids.append(oid)
            seen.add(oid)

    if not instansi_ids:
        return {}

    instansi_map = {}
    for instansi in instansi_col.find({'_id': {'$in': instansi_ids}}):
        instansi_map[str(instansi['_id'])] = instansi.get('nama_instansi', '-')
    return instansi_map


def _serialize_item(doc, owner_map, instansi_map):
    created_at_local = _to_local_datetime(doc.get('created_at'))
    tanggal = created_at_local.strftime('%d %b %Y') if isinstance(created_at_local, datetime) else '-'
    waktu = created_at_local.strftime('%H:%M') if isinstance(created_at_local, datetime) else ''

    owner_key = _stringify_object_id(doc.get('created_by'))
    owner_name = owner_map.get(owner_key) if owner_key else None

    instansi_key = _stringify_object_id(doc.get('instansi_id'))
    instansi_name = doc.get('instansi_nama') or (instansi_map.get(instansi_key) if instansi_key else None)

    hb_value = doc.get('hb')
    try:
        hb_text = f"{float(hb_value):.1f}"
    except (TypeError, ValueError):
        hb_text = '-'

    return {
        '_id': str(doc['_id']),
        'nama_pasien': doc.get('nama_pasien'),
        'nik': doc.get('nik'),
        'hb': hb_text,
        'gravida': doc.get('gravida'),
        'hasil_risiko': doc.get('hasil_risiko'),
        'hasil_anemia': doc.get('hasil_anemia'),
        'hasil_gravida': doc.get('hasil_gravida'),
        'tanggal': tanggal,
        'waktu': waktu,
        'nama_perawat': owner_name,
        'instansi_id': instansi_key,
        'instansi_nama': instansi_name or '-',
    }


def _build_chart(docs, start_local, end_local):
    timeline = {}
    for doc in docs:
        created_at_local = _to_local_datetime(doc.get('created_at'))
        if not isinstance(created_at_local, datetime):
            continue
        day_key = created_at_local.date().isoformat()
        counter = timeline.setdefault(day_key, {'total': 0, 'anemia': 0})
        counter['total'] += 1
        if doc.get('hasil_anemia') == 'Anemia':
            counter['anemia'] += 1

    totals = []
    anemia_counts = []
    labels = []

    cursor = start_local
    while cursor < end_local:
        key = cursor.date().isoformat()
        labels.append(cursor.strftime('%d %b'))
        counter = timeline.get(key, {'total': 0, 'anemia': 0})
        totals.append(counter['total'])
        anemia_counts.append(counter['anemia'])
        cursor += timedelta(days=1)

    return {
        'labels': labels,
        'datasets': [
            {
                'label': 'Total Pemeriksaan',
                'data': totals,
                'backgroundColor': 'rgba(111, 66, 193, 0.4)',
                'borderColor': '#6f42c1',
                'borderWidth': 1.5,
            },
            {
                'label': 'Kasus Anemia',
                'data': anemia_counts,
                'backgroundColor': 'rgba(220, 53, 69, 0.35)',
                'borderColor': '#dc3545',
                'borderWidth': 1.5,
            },
        ],
    }


def _collect_report(jenis, args):
    instansi_filter = _parse_instansi_args(args) if _is_superadmin() else []
    start_local, end_local = _parse_range(jenis, args)

    start_utc = _to_utc_naive(start_local)
    end_utc = _to_utc_naive(end_local)

    query = _filter_by_user(instansi_filter)
    filter_query = {**query, 'created_at': {'$gte': start_utc, '$lt': end_utc}}

    docs = list(pasien_col.find(filter_query).sort('created_at', -1))
    owner_map = _build_owner_map(docs)
    instansi_map = _build_instansi_map(docs, instansi_filter)

    items = [_serialize_item(doc, owner_map, instansi_map) for doc in docs]
    total = len(items)
    total_anemia = sum(1 for item in items if item.get('hasil_anemia') == 'Anemia')
    total_non = max(total - total_anemia, 0)

    selected_instansi = [str(oid) for oid in instansi_filter]
    selected_names = [instansi_map.get(str(oid), '-') for oid in instansi_filter] if instansi_filter else []

    chart = _build_chart(docs, start_local, end_local)
    rentang = {
        'mulai': start_local.strftime('%d %b %Y'),
        'selesai': (end_local - timedelta(days=1)).strftime('%d %b %Y'),
        'jenis': jenis,
    }

    return {
        'jenis': jenis,
        'start': start_local,
        'end': end_local,
        'items': items,
        'stats': {
            'total': total,
            'anemia': total_anemia,
            'non_anemia': total_non,
        },
        'chart': chart,
        'rentang': rentang,
        'instansi_map': instansi_map,
        'selected_instansi': selected_instansi,
        'selected_instansi_nama': [name for name in selected_names if name and name != '-'],
    }


def _build_pdf(context):
    try:
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.pdfgen import canvas
        from reportlab.lib.units import cm
    except ImportError:
        return None, 'ReportLab belum terinstal. Jalankan `pip install reportlab` untuk menggunakan fitur eksport PDF.'

    buffer = BytesIO()
    page_size = landscape(A4)
    c = canvas.Canvas(buffer, pagesize=page_size)
    width, height = page_size
    margin = 1.8 * cm

    columns = [
        ('No', 0.8 * cm),
        ('Nama Pasien', 6.0 * cm),
        ('Instansi', 5.8 * cm),
        ('Hb / Gravida', 2.5 * cm),
        ('Hasil', 4.0 * cm),
        ('Tanggal', 3.2 * cm),
        ('Perawat', 3.4 * cm),
    ]

    def _short_text(text, max_chars=36):
        text = (text or '').strip()
        if len(text) <= max_chars:
            return text
        return text[: max_chars - 1] + '…'

    def _draw_header(page_title):
        c.setFont('Helvetica-Bold', 14)
        c.drawString(margin, height - margin, page_title)

        info_y = height - margin - 16
        c.setFont('Helvetica', 10)
        c.drawString(margin, info_y, f"Rentang: {context['rentang']['mulai']} - {context['rentang']['selesai']}")
        info_y -= 14

        stats = context['stats']
        c.drawString(
            margin,
            info_y,
            f"Total: {stats['total']} | Anemia: {stats['anemia']} | Non Anemia: {stats['non_anemia']}",
        )
        info_y -= 14

        selected_instansi = context.get('selected_instansi_nama') or []
        if selected_instansi:
            c.drawString(margin, info_y, f"Instansi: {', '.join(selected_instansi)}")
            info_y -= 14

        c.line(margin, info_y, width - margin, info_y)
        return info_y - 8

    def _draw_table_header(y_pos):
        c.setFont('Helvetica-Bold', 8.5)
        cursor_x = margin
        for title, col_width in columns:
            c.drawString(cursor_x, y_pos, title)
            cursor_x += col_width
        c.line(margin, y_pos - 3, width - margin, y_pos - 3)
        return y_pos - 12

    y = _draw_header('Laporan Pasien SIPANAH')
    y = _draw_table_header(y)

    c.setFont('Helvetica', 8)
    for idx, item in enumerate(context['items'], start=1):
        if y < margin + 40:
            c.showPage()
            y = _draw_header('Laporan Pasien SIPANAH (lanjutan)')
            y = _draw_table_header(y)
            c.setFont('Helvetica', 8)

        cursor_x = margin

        tanggal_str = item.get('tanggal', '-')
        waktu_str = item.get('waktu', '')
        tanggal_full = tanggal_str if not waktu_str else f"{tanggal_str} {waktu_str}"

        hasil = ' / '.join(
            filter(
                None,
                [
                    item.get('hasil_anemia'),
                    item.get('hasil_risiko'),
                    item.get('hasil_gravida'),
                ],
            )
        ) or '-'

        row_values = [
            str(idx),
            _short_text(item.get('nama_pasien', '-'), 38),
            _short_text(item.get('instansi_nama', '-'), 36),
            f"{item.get('hb', '-')}/{item.get('gravida') or '-'}",
            _short_text(hasil, 42),
            _short_text(tanggal_full, 28),
            _short_text(item.get('nama_perawat') or '-', 32),
        ]

        for value, (_, col_width) in zip(row_values, columns):
            c.drawString(cursor_x, y, value)
            cursor_x += col_width

        y -= 12

    c.save()
    buffer.seek(0)
    return buffer, None


def _sanitize_sheet_name(name):
    name = (name or 'Sheet').strip()
    invalid = set('[]:*?/\\')
    sanitized = ''.join(ch for ch in name if ch not in invalid)
    sanitized = sanitized or 'Sheet'
    return sanitized[:31]


def _build_excel(context, combine=True):
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font
        from openpyxl.utils import get_column_letter
    except ImportError:
        return None, 'OpenPyXL belum terinstal. Jalankan `pip install openpyxl` untuk menggunakan fitur eksport Excel.'

    workbook = Workbook()
    items = context.get('items', [])
    instansi_map = context.get('instansi_map') or {}

    headers = [
        'No',
        'Nama Pasien',
        'NIK',
        'Instansi',
        'Hb (g/dL)',
        'Gravida',
        'Hasil Anemia',
        'Hasil Risiko',
        'Hasil Gravida',
        'Tanggal',
        'Waktu',
        'Perawat',
    ]

    def _populate_sheet(ws, rows, title):
        ws.title = _sanitize_sheet_name(title or 'Laporan')
        ws.sheet_view.showGridLines = True

        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
        ws.cell(row=1, column=1, value=title or 'Laporan Pasien').font = Font(bold=True, size=14)

        rentang_label = f"Rentang: {context['rentang']['mulai']} - {context['rentang']['selesai']}"
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(headers))
        ws.cell(row=2, column=1, value=rentang_label).font = Font(size=11)

        stats = context['stats']
        stats_label = f"Total: {stats['total']} | Anemia: {stats['anemia']} | Non Anemia: {stats['non_anemia']}"
        ws.merge_cells(start_row=3, start_column=1, end_row=3, end_column=len(headers))
        ws.cell(row=3, column=1, value=stats_label).font = Font(size=11)

        ws.append([])

        header_row_index = ws.max_row + 1
        ws.freeze_panes = f"A{header_row_index + 1}"

        header_font = Font(bold=True)
        alignment_center = Alignment(vertical='center', wrap_text=True)
        alignment_left = Alignment(vertical='center')

        width_tracker = [len(h) + 2 for h in headers]

        for col_index, header in enumerate(headers, start=1):
            cell = ws.cell(row=header_row_index, column=col_index, value=header)
            cell.font = header_font
            cell.alignment = alignment_center

        for position, row in enumerate(rows, start=1):
            data_row_index = header_row_index + position
            instansi_label = row.get('instansi_nama') or instansi_map.get(row.get('instansi_id'), '-') or '-'
            hb_cell = row.get('hb')
            if hb_cell in (None, '-', ''):
                hb_value = '-'
            else:
                try:
                    hb_value = float(hb_cell)
                except (TypeError, ValueError):
                    hb_value = hb_cell

            values = [
                position,
                row.get('nama_pasien') or '-',
                row.get('nik') or '-',
                instansi_label,
                hb_value,
                row.get('gravida') or '-',
                row.get('hasil_anemia') or '-',
                row.get('hasil_risiko') or '-',
                row.get('hasil_gravida') or '-',
                row.get('tanggal') or '-',
                row.get('waktu') or '',
                row.get('nama_perawat') or '-',
            ]

            for col_index, value in enumerate(values, start=1):
                cell = ws.cell(row=data_row_index, column=col_index, value=value)
                cell.alignment = alignment_left if col_index in (2, 3, 4, 12) else alignment_center
                width_tracker[col_index - 1] = max(width_tracker[col_index - 1], len(str(value)) + 2)

        for idx, width in enumerate(width_tracker, start=1):
            ws.column_dimensions[get_column_letter(idx)].width = min(width, 40)

        if not rows:
            empty_row_index = header_row_index + 1
            ws.merge_cells(start_row=empty_row_index, start_column=1, end_row=empty_row_index, end_column=len(headers))
            cell = ws.cell(row=empty_row_index, column=1, value='Tidak ada data pada rentang ini.')
            cell.alignment = alignment_center

    if combine:
        sheet = workbook.active
        _populate_sheet(sheet, items, 'Laporan Keseluruhan')
    else:
        workbook.remove(workbook.active)
        grouped = defaultdict(list)
        for row in items:
            instansi_name = row.get('instansi_nama')
            if not instansi_name or instansi_name == '-':
                instansi_name = instansi_map.get(row.get('instansi_id'), 'Tanpa Instansi') or 'Tanpa Instansi'
            grouped[instansi_name].append(row)

        selected_names = context.get('selected_instansi_nama') or []
        for name in selected_names:
            grouped.setdefault(name, [])

        if not grouped:
            sheet = workbook.create_sheet(title='Tidak Ada Data')
            _populate_sheet(sheet, [], 'Tidak Ada Data')
        else:
            for name in sorted(grouped.keys(), key=lambda value: value.lower()):
                sheet = workbook.create_sheet(title=_sanitize_sheet_name(name))
                _populate_sheet(sheet, grouped[name], name)

    stream = BytesIO()
    workbook.save(stream)
    stream.seek(0)
    return stream, None


@laporan.route('/laporan', methods=['GET'])
def halaman_laporan():
    if not _require_login():
        return redirect(url_for('index.index_'))
    return render_template('admin/laporan.html')


@laporan.route('/rekap', methods=['GET'])
def halaman_rekap():
    if not _require_login():
        return redirect(url_for('index.index_'))
    if not _is_superadmin():
        return redirect(url_for('laporan.halaman_laporan'))
    return render_template('admin/rekap_laporan.html')


@laporan.route('/laporan/data', methods=['GET'])
def data_laporan():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    jenis = request.args.get('jenis', 'mingguan')
    context = _collect_report(jenis, request.args)

    response_data = {
        'items': context['items'],
        'stats': context['stats'],
        'chart': context['chart'],
        'rentang': context['rentang'],
        'selected_instansi': context['selected_instansi'],
        'selected_instansi_nama': context['selected_instansi_nama'],
    }

    return jsonify({'status': 'success', 'data': response_data})


@laporan.route('/laporan/instansi', methods=['GET'])
def daftar_instansi():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401
    if not _is_superadmin():
        return jsonify({'status': 'error', 'message': 'Akses tidak diizinkan.'}), 403

    data = []
    for instansi in instansi_col.find().sort('nama_instansi', 1):
        data.append({
            '_id': str(instansi['_id']),
            'nama': instansi.get('nama_instansi', '-')
        })

    return jsonify({'status': 'success', 'data': data})


@laporan.route('/laporan/cetak', methods=['GET'])
def cetak_laporan():
    if not _require_login():
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu.'}), 401

    jenis = request.args.get('jenis', 'mingguan')
    format_type = request.args.get('format', 'pdf').lower()
    context = _collect_report(jenis, request.args)

    if format_type == 'excel':
        gabungkan = request.args.get('gabungkan', '1') not in ('0', 'false', 'False')
        excel_buffer, error = _build_excel(context, combine=gabungkan)
        if error:
            return jsonify({'status': 'error', 'message': error}), 500

        filename = f"laporan_pasien_{context['rentang']['mulai'].replace(' ', '_')}_sd_{context['rentang']['selesai'].replace(' ', '_')}.xlsx"
        return send_file(
            excel_buffer,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name=filename
        )

    pdf_buffer, error = _build_pdf(context)
    if error:
        return jsonify({'status': 'error', 'message': error}), 500

    filename = f"laporan_pasien_{context['rentang']['mulai'].replace(' ', '_')}_sd_{context['rentang']['selesai'].replace(' ', '_')}.pdf"
    return send_file(pdf_buffer, mimetype='application/pdf', as_attachment=True, download_name=filename)
