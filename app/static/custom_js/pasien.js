(function ($) {
    const state = {
        daftar: [],
        mode: 'create',
        currentId: null
    };

    const $modal = $('#modalPasien');
    const $form = $('#formPasien');
    const $pencarian = $('#pencarianPasien');
    const $infoTotal = $('#info-total-pasien');
    const buildUrl = window.withAppPrefix
        ? window.withAppPrefix
        : function (path) {
            if (!path || typeof path !== 'string') {
                return path || '';
            }
            return path.startsWith('/') ? path : `/${path}`;
        };

    function formatNumber(value) {
        return new Intl.NumberFormat('id-ID').format(value || 0);
    }

    function formatTanggal(value) {
        return value || '-';
    }

    function formatHb(value) {
        if (value === null || value === undefined) {
            return '-';
        }
        return `${parseFloat(value).toFixed(1)} g/dL`;
    }

    function computeDerived({ umur, hb, gravida }) {
        const hasil = {
            risiko: 'Risiko Normal',
            anemia: 'Tidak Anemia',
            gravida: 'Primigravida'
        };

        if (Number(umur) >= 35) {
            hasil.risiko = 'Risiko Tinggi';
        }

        if (Number(hb) < 11) {
            hasil.anemia = 'Anemia';
        }

        const g = Number(gravida);
        if (g >= 5) {
            hasil.gravida = 'Grandemultigravida';
        } else if (g >= 2) {
            hasil.gravida = 'Multigravida';
        }

        return hasil;
    }

    function tampilkanHasilOtomatis(data) {
        const hasil = computeDerived(data);
        $('#hasil_risiko').text(hasil.risiko);
        $('#hasil_anemia').text(hasil.anemia);
        $('#hasil_gravida').text(hasil.gravida);
    }

    function getModalInstance(getOrCreate = false) {
        const modalApi = window.bootstrap && window.bootstrap.Modal;
        if (!modalApi) {
            return null;
        }
        try {
            return getOrCreate ? modalApi.getOrCreateInstance($modal[0]) : modalApi.getInstance($modal[0]);
        } catch (error) {
            console.error('Modal instance error:', error);
            return null;
        }
    }

    function hideModal() {
        const modal = getModalInstance();
        if (modal) {
            modal.hide();
            return;
        }
        if (typeof $modal.modal === 'function') {
            $modal.modal('hide');
        }
    }

    function showModal() {
        const modal = getModalInstance(true);
        if (modal) {
            modal.show();
            return;
        }
        if (typeof $modal.modal === 'function') {
            $modal.modal('show');
        }
    }

    function bersihkanForm() {
        state.mode = 'create';
        state.currentId = null;
        $form[0].reset();
        $('#hb').val(0);
        $('#gravida').val(0);
        $('#partus').val(0);
        $('#abortus').val(0);
        $('#keluhan').val('');
        tampilkanHasilOtomatis({ umur: 0, hb: 0, gravida: 0 });
        $('#modalPasienLabel').text('Tambah Pasien');
        $('#btnSimpanPasien').text('Simpan Data');
    }

    function isiForm(pasien) {
        $('#pasienId').val(pasien._id);
        $('#nama_pasien').val(pasien.nama_pasien || '');
        $('#nik').val(pasien.nik || '');
        $('#umur').val(pasien.umur ?? '');
        $('#nama_suami').val(pasien.nama_suami || '');
        $('#alamat').val(pasien.alamat || '');
        $('#keluhan').val(pasien.keluhan || '');
        $('#hb').val(pasien.hb ?? 0);
        $('#gravida').val(pasien.gravida ?? 0);
        $('#partus').val(pasien.partus ?? 0);
        $('#abortus').val(pasien.abortus ?? 0);
        tampilkanHasilOtomatis({ umur: pasien.umur, hb: pasien.hb, gravida: pasien.gravida });
    }

    function renderEmptyRow(message) {
        return `<tr><td colspan="5" class="text-center py-5 text-muted">${message}</td></tr>`;
    }

    function renderRow(pasien) {
        const badgeClass = pasien.hasil_anemia === 'Anemia' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success';
        const hasilText = `${pasien.hasil_anemia || '-'} / ${pasien.hasil_risiko || '-'}`;
        const ownerInfo = pasien.nama_perawat ? `<small class="text-muted d-block">Perawat: ${pasien.nama_perawat}</small>` : '';
        const instansiInfo = pasien.instansi_nama ? `<small class="text-muted d-block">Instansi: ${pasien.instansi_nama}</small>` : '';
        const keluhanInfo = pasien.keluhan ? `<small class="text-muted d-block">Keluhan: ${pasien.keluhan}</small>` : '';

        return `
            <tr>
                <td>
                    <div class="d-flex flex-column">
                        <span class="fw-semibold">${pasien.nama_pasien || '-'}</span>
                        <small class="text-muted">NIK: ${pasien.nik || '-'}</small>
                        ${instansiInfo}
                        ${keluhanInfo}
                        ${ownerInfo}
                    </div>
                </td>
                <td>
                    <span class="fw-semibold">${formatHb(pasien.hb)}</span>
                    <small class="text-muted d-block">Gravida: ${pasien.gravida || '-'}</small>
                </td>
                <td>
                    <span class="badge rounded-pill ${badgeClass} px-3 py-2">${hasilText}</span>
                    <small class="text-muted d-block">${pasien.hasil_gravida || '-'}</small>
                </td>
                <td>
                    <div class="d-flex flex-column">
                        <span class="fw-semibold">${formatTanggal(pasien.created_at)}</span>
                        ${pasien.updated_at ? `<small class="text-muted">Update: ${pasien.updated_at}</small>` : ''}
                    </div>
                </td>
                <td class="text-center">
                    <div class="btn-group">
                        <button class="btn btn-sm btn-outline-primary btnEdit" data-id="${pasien._id}"><i class="bi bi-pencil"></i></button>
                        <button class="btn btn-sm btn-outline-danger btnDelete" data-id="${pasien._id}"><i class="bi bi-trash"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }

    function renderTable(data) {
        const $tbody = $('#tabelPasien');
        if (!data.length) {
            $tbody.html(renderEmptyRow('Belum ada data pasien'));
            $infoTotal.text('0 pasien');
            return;
        }

        const rows = data.map(renderRow).join('');
        $tbody.html(rows);
        $infoTotal.text(`${formatNumber(data.length)} pasien`);
    }

    function filterData(keyword) {
        keyword = keyword.toLowerCase();
        if (!keyword) {
            return state.daftar;
        }
        return state.daftar.filter((item) => {
            return [
                item.nama_pasien,
                item.nik,
                item.hasil_anemia,
                item.hasil_risiko,
                item.hasil_gravida,
                item.nama_perawat
            ].some((field) => (field || '').toString().toLowerCase().includes(keyword));
        });
    }

    function muatData() {
        $.ajax({
            url: buildUrl('/pasien/data'),
            method: 'GET',
            dataType: 'json'
        }).done(function (response) {
            if (response.status === 'success') {
                state.daftar = response.data || [];
                renderTable(filterData($pencarian.val()));
            } else {
                Swal.fire('Gagal', response.message || 'Tidak dapat memuat data pasien.', 'error');
            }
        }).fail(function () {
            Swal.fire('Gagal', 'Terjadi kesalahan saat menghubungi server.', 'error');
        });
    }

    function ambilDataForm() {
        return {
            nama_pasien: $('#nama_pasien').val().trim(),
            nik: $('#nik').val().trim(),
            umur: Number($('#umur').val()),
            nama_suami: $('#nama_suami').val().trim(),
            alamat: $('#alamat').val().trim(),
            keluhan: $('#keluhan').val().trim(),
            hb: Number($('#hb').val()),
            gravida: Number($('#gravida').val()),
            partus: Number($('#partus').val() || 0),
            abortus: Number($('#abortus').val() || 0)
        };
    }

    function simpanData() {
        const data = ambilDataForm();
        const url = state.mode === 'create' ? buildUrl('/pasien') : buildUrl(`/pasien/${state.currentId}`);
        const method = state.mode === 'create' ? 'POST' : 'PUT';

        $.ajax({
            url,
            method,
            contentType: 'application/json',
            data: JSON.stringify(data),
            dataType: 'json'
        }).done(function (response) {
            if (response.status === 'success') {
                Swal.fire('Berhasil', response.message, 'success');
                hideModal();
                bersihkanForm();
                muatData();
            } else {
                Swal.fire('Gagal', response.message || 'Data tidak valid.', 'error');
            }
        }).fail(function (xhr) {
            const message = xhr.responseJSON?.message || 'Terjadi kesalahan saat menyimpan data.';
            Swal.fire('Gagal', message, 'error');
        });
    }

    function hapusData(id) {
        Swal.fire({
            title: 'Hapus data?',
            text: 'Data pasien akan dihapus permanen.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Ya, hapus'
        }).then(function (result) {
            if (!result.isConfirmed) {
                return;
            }

            $.ajax({
                url: `/pasien/${id}`,
                method: 'DELETE',
                dataType: 'json'
            }).done(function (response) {
                if (response.status === 'success') {
                    Swal.fire('Terhapus', response.message, 'success');
                    muatData();
                } else {
                    Swal.fire('Gagal', response.message || 'Data tidak ditemukan.', 'error');
                }
            }).fail(function () {
                Swal.fire('Gagal', 'Terjadi kesalahan saat menghapus data.', 'error');
            });
        });
    }

    function handleEditClick(id) {
        const pasien = state.daftar.find((item) => item._id === id);
        if (!pasien) {
            Swal.fire('Gagal', 'Data pasien tidak ditemukan.', 'error');
            return;
        }
        state.mode = 'edit';
        state.currentId = id;
        $('#modalPasienLabel').text('Edit Data Pasien');
        $('#btnSimpanPasien').text('Perbarui Data');
        isiForm(pasien);
        showModal();
    }

    $form.on('submit', function (event) {
        event.preventDefault();
        simpanData();
    });

    $modal.on('hidden.bs.modal', function () {
        bersihkanForm();
    });

    $('#btnTambahPasien').on('click', function () {
        bersihkanForm();
    });

    $('#umur, #hb, #gravida').on('input', function () {
        const data = {
            umur: Number($('#umur').val()),
            hb: Number($('#hb').val()),
            gravida: Number($('#gravida').val())
        };
        tampilkanHasilOtomatis(data);
    });

    $pencarian.on('input', function () {
        renderTable(filterData($(this).val()));
    });

    $('#tabelPasien').on('click', '.btnEdit', function () {
        const id = $(this).data('id');
        handleEditClick(id);
    });

    $('#tabelPasien').on('click', '.btnDelete', function () {
        const id = $(this).data('id');
        hapusData(id);
    });

    $(document).ready(function () {
        bersihkanForm();
        muatData();
    });

})(window.jQuery);
