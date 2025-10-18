(function ($) {
    const state = {
        chart: null,
        filter: {
            jenis: 'mingguan',
            instansi: []
        }
    };

    const buildUrl = window.withAppPrefix
        ? window.withAppPrefix
        : path => (path.startsWith('/') ? path : `/${path}`);

    const $selectJenis = $('#pilihRentang');
    const $fields = $('[data-filter]');
    const $tableBody = $('#laporanTabel');
    const $rentangText = $('#rentangText');
    const $instansiText = $('#instansiText');
    const $jumlahTotal = $('#jumlah-total');
    const $jumlahAnemia = $('#jumlah-anemia');
    const $jumlahNon = $('#jumlah-non');
    const $btnTerapkan = $('#btnTerapkan');
    const $btnCetakPdf = $('#btnCetakPdf');
    const $btnCetakExcel = $('#btnCetakExcel');
    const $instansiSelect = $('#filterInstansi');
    const $gabungkanExcel = $('#gabungkanExcel');

    function formatNumber(value) {
        return new Intl.NumberFormat('id-ID').format(value || 0);
    }

    function defaultDate() {
        const today = new Date();
        return today.toISOString().slice(0, 10);
    }

    function defaultWeek() {
        const today = new Date();
        const target = new Date(today.valueOf());
        const dayNr = (today.getDay() + 6) % 7;
        target.setDate(target.getDate() - dayNr + 3);
        const firstThursday = new Date(target.getFullYear(), 0, 4);
        const weekNumber = 1 + Math.round(((target.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
        const weekString = weekNumber < 10 ? `0${weekNumber}` : weekNumber;
        return `${target.getFullYear()}-W${weekString}`;
    }

    function defaultMonth() {
        const today = new Date();
        const month = today.getMonth() + 1;
        const monthString = month < 10 ? `0${month}` : month;
        return `${today.getFullYear()}-${monthString}`;
    }

    function defaultYear() {
        return new Date().getFullYear();
    }

    function setDefaultInputs() {
        $('#filterHarian').val(defaultDate());
        $('#filterMingguan').val(defaultWeek());
        $('#filterBulanan').val(defaultMonth());
        $('#filterTahunan').val(defaultYear());
    }

    function toggleFields(jenis) {
        $fields.hide();
        $fields.filter(`[data-filter="${jenis}"]`).show();
    }

    function buildParams() {
        const jenis = $selectJenis.val();
        const params = { jenis };

        if (jenis === 'harian') {
            params.tanggal = $('#filterHarian').val() || defaultDate();
        } else if (jenis === 'mingguan') {
            params.minggu = $('#filterMingguan').val() || defaultWeek();
        } else if (jenis === 'bulanan') {
            params.bulan = $('#filterBulanan').val() || defaultMonth();
        } else if (jenis === 'tahunan') {
            params.tahun = $('#filterTahunan').val() || defaultYear();
        }

        if ($instansiSelect.length) {
            const selectedInstansi = $instansiSelect.val() || [];
            if (selectedInstansi.length) {
                params.instansi = selectedInstansi;
            }
            state.filter.instansi = selectedInstansi;
        } else {
            delete params.instansi;
            state.filter.instansi = [];
        }

        state.filter = { ...state.filter, ...params };
        return params;
    }

    function renderTable(items) {
        if (!items.length) {
            $tableBody.html('<tr><td colspan="5" class="text-center py-5 text-muted">Belum ada data pada rentang ini</td></tr>');
            return;
        }

        const rows = items.map(function (item, index) {
            const badgeClass = item.hasil_anemia === 'Anemia' ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success';
            const hasilText = `${item.hasil_anemia || '-'} / ${item.hasil_risiko || '-'}`;
            const instansiInfo = item.instansi_nama && item.instansi_nama !== '-' ? `<small class="text-muted d-block">Instansi: ${item.instansi_nama}</small>` : '';
            const perawatInfo = item.nama_perawat ? `<small class="text-muted d-block">Perawat: ${item.nama_perawat}</small>` : '';
            const hbText = item.hb && item.hb !== '-' ? item.hb : '-';

            return `
                <tr>
                    <td class="fw-semibold">${index + 1}</td>
                    <td>
                        <div class="d-flex flex-column">
                            <span class="fw-semibold">${item.nama_pasien || '-'}</span>
                            <small class="text-muted">NIK: ${item.nik || '-'}</small>
                            ${instansiInfo}
                            ${perawatInfo}
                        </div>
                    </td>
                    <td>
                        <span class="fw-semibold">${hbText} g/dL</span>
                        <small class="text-muted d-block">Gravida: ${item.gravida || '-'}</small>
                    </td>
                    <td>
                        <span class="badge badge-soft ${badgeClass}">${hasilText}</span>
                        <small class="text-muted d-block">${item.hasil_gravida || '-'}</small>
                    </td>
                    <td>
                        <div class="d-flex flex-column">
                            <span class="fw-semibold">${item.tanggal || '-'}</span>
                            <small class="text-muted">${item.waktu || ''}</small>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        $tableBody.html(rows);
    }

    function renderChart(chart) {
        const canvas = document.getElementById('laporan-chart');
        if (!canvas || !chart) {
            return;
        }

        const data = {
            labels: chart.labels || [],
            datasets: chart.datasets || [],
        };

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: '#6c757d'
                    }
                },
                tooltip: {
                    callbacks: {
                        label(context) {
                            return `${context.dataset.label}: ${context.formattedValue}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#6c757d',
                        precision: 0
                    },
                    grid: {
                        color: 'rgba(108, 117, 125, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#6c757d'
                    },
                    grid: {
                        display: false
                    }
                }
            }
        };

        if (state.chart) {
            state.chart.data = data;
            state.chart.options = options;
            state.chart.update();
            return;
        }

        state.chart = new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data,
            options
        });
    }

    function updateStats(stats) {
        $jumlahTotal.text(formatNumber(stats.total));
        $jumlahAnemia.text(formatNumber(stats.anemia));
        $jumlahNon.text(formatNumber(stats.non_anemia));
    }

    function updateRentang(rentang) {
        if (!rentang) {
            $rentangText.text('-');
            return;
        }
        if (rentang.mulai === rentang.selesai) {
            $rentangText.text(rentang.mulai);
        } else {
            $rentangText.text(`${rentang.mulai} - ${rentang.selesai}`);
        }
    }

    function updateInstansiInfo(selectedNames) {
        if (!$instansiText || !$instansiText.length) {
            return;
        }
        if (selectedNames && selectedNames.length) {
            $instansiText.text(selectedNames.join(', '));
        } else {
            $instansiText.text('Semua instansi');
        }
    }

    function fetchData() {
        const params = buildParams();
        $.ajax({
            url: buildUrl('/laporan/data'),
            method: 'GET',
            data: params,
            dataType: 'json',
            traditional: true
        }).done(function (response) {
            if (response.status === 'success') {
                const data = response.data;
                renderTable(data.items || []);
                updateStats(data.stats || { total: 0, anemia: 0, non_anemia: 0 });
                updateRentang(data.rentang);
                updateInstansiInfo(data.selected_instansi_nama);
                if (data.chart) {
                    renderChart(data.chart);
                }
            } else {
                Swal.fire('Gagal', response.message || 'Tidak dapat memuat laporan.', 'error');
            }
        }).fail(function () {
            Swal.fire('Gagal', 'Terjadi kesalahan saat mengambil data laporan.', 'error');
        });
    }

    function extractFilename(headers, fallback) {
        const disposition = headers.get('content-disposition');
        if (!disposition) {
            return fallback;
        }
        const match = /filename\*=UTF-8''([^;]+)|filename=\"?([^\";]+)\"?/i.exec(disposition);
        if (!match) {
            return fallback;
        }
        const filename = match[1] || match[2];
        try {
            return decodeURIComponent(filename);
        } catch (error) {
            return filename;
        }
    }

    function cetakLaporan(format) {
        const params = buildParams();
        params.format = format;

        if (format === 'excel' && $gabungkanExcel && $gabungkanExcel.length) {
            params.gabungkan = $gabungkanExcel.is(':checked') ? '1' : '0';
        }

        const query = $.param(params, true);
        const url = buildUrl(`/laporan/cetak?${query}`);

        fetch(url, { credentials: 'same-origin' })
            .then(function (response) {
                if (!response.ok) {
                    return response.json().then(function (err) {
                        throw new Error(err.message || 'Gagal mengekspor laporan.');
                    }).catch(function () {
                        throw new Error('Gagal mengekspor laporan.');
                    });
                }

                const contentType = (response.headers.get('content-type') || '').toLowerCase();
                if (format === 'pdf' && !contentType.includes('application/pdf')) {
                    throw new Error('Respons tidak valid untuk PDF.');
                }
                if (format === 'excel' && !contentType.includes('spreadsheetml')) {
                    throw new Error('Respons tidak valid untuk Excel.');
                }

                return response.blob().then(function (blob) {
                    const fallbackName = format === 'pdf' ? 'laporan_pasien.pdf' : 'laporan_pasien.xlsx';
                    const filename = extractFilename(response.headers, fallbackName);
                    const downloadUrl = window.URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = downloadUrl;
                    link.download = filename;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(downloadUrl);
                });
            })
            .catch(function (error) {
                Swal.fire('Gagal', error.message, 'error');
            });
    }

    function fetchInstansiOptions() {
        if (!$instansiSelect.length) {
            return $.Deferred().resolve().promise();
        }

        const deferred = $.Deferred();

        $.ajax({
            url: buildUrl('/laporan/instansi'),
            method: 'GET',
            dataType: 'json'
        }).done(function (response) {
            if (response.status === 'success') {
                const options = response.data.map(function (item) {
                    return `<option value="${item._id}">${item.nama}</option>`;
                });
                $instansiSelect.html(options.join(''));
                $instansiSelect.find('option').prop('selected', true);
                deferred.resolve();
            } else {
                Swal.fire('Gagal', response.message || 'Tidak dapat memuat daftar instansi.', 'error');
                deferred.reject();
            }
        }).fail(function () {
            Swal.fire('Gagal', 'Terjadi kesalahan saat mengambil data instansi.', 'error');
            deferred.reject();
        });

        return deferred.promise();
    }

    $selectJenis.on('change', function () {
        toggleFields($(this).val());
    });

    $btnTerapkan.on('click', function () {
        fetchData();
    });

    if ($btnCetakPdf && $btnCetakPdf.length) {
        $btnCetakPdf.on('click', function (event) {
            event.preventDefault();
            cetakLaporan('pdf');
        });
    }

    if ($btnCetakExcel && $btnCetakExcel.length) {
        $btnCetakExcel.on('click', function (event) {
            event.preventDefault();
            cetakLaporan('excel');
        });
    }

    $(document).ready(function () {
        setDefaultInputs();
        toggleFields($selectJenis.val());
        fetchInstansiOptions()
            .always(function () {
                fetchData();
            });
    });

})(window.jQuery);
