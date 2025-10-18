(function ($) {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : (path) => (path && typeof path === 'string' && !path.startsWith('/') ? `/${path}` : path || '');

  const state = {
    daftar: [],
    selectedId: null,
    unread: 0
  };

  const $tableBody = $('#dataPesan');
  const $totalPesan = $('#totalPesan');
  const $refreshBtn = $('#refreshPesan');

  const modalElement = document.getElementById('modalDetailPesan');
  const $modal = $('#modalDetailPesan');

  const getModalInstance = (getOrCreate = false) => {
    const Modal = window.bootstrap && window.bootstrap.Modal;
    if (!Modal || !modalElement) {
      return null;
    }
    try {
      return getOrCreate ? Modal.getOrCreateInstance(modalElement) : Modal.getInstance(modalElement);
    } catch (error) {
      console.error('Gagal mengakses modal detail pesan:', error);
      return null;
    }
  };

  const showModal = () => {
    const modal = getModalInstance(true);
    if (modal) {
      modal.show();
      return;
    }
    if ($modal.length && typeof $modal.modal === 'function') {
      $modal.modal('show');
    }
  };

  const $detailNama = $('#detailNama');
  const $detailEmail = $('#detailEmail');
  const $detailStatus = $('#detailStatus');
  const $detailWaktu = $('#detailWaktu');
  const $detailPesan = $('#detailPesan');
  const $btnMarkReadModal = $('#btnMarkReadModal');

  const applyBadge = (count) => {
    if (typeof window.refreshMessageBadge === 'function') {
      window.refreshMessageBadge();
      return;
    }

    const badgeEl = document.getElementById('messageBadge');
    const iconEl = document.getElementById('messageIcon');
    if (!badgeEl) {
      return;
    }

    if (count > 0) {
      badgeEl.textContent = count;
      badgeEl.classList.remove('d-none');
      iconEl && iconEl.classList.add('text-danger');
    } else {
      badgeEl.classList.add('d-none');
      iconEl && iconEl.classList.remove('text-danger');
    }
  };

  const escapeHtml = (value) => {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const truncate = (value, max = 120) => {
    const text = value ? String(value) : '';
    if (text.length <= max) {
      return text;
    }
    return `${text.slice(0, max)}…`;
  };

  const findMessage = (id) => state.daftar.find((item) => item._id === id);

  const updateTotalLabel = () => {
    const count = state.daftar.length;
    if ($totalPesan.length) {
      $totalPesan.text(`${count} Pesan`);
    }
  };

  const renderTable = () => {
    if (!$tableBody.length) {
      return;
    }

    if (!state.daftar.length) {
      $tableBody.html(`
        <tr>
          <td colspan="5" class="text-center text-muted py-4">
            Belum ada pesan masuk.
          </td>
        </tr>
      `);
      updateTotalLabel();
      applyBadge(state.unread);
      return;
    }

    const rows = state.daftar
      .map((item, index) => {
        const statusBadge = item.dibaca
          ? '<span class="badge rounded-pill text-bg-success">Dibaca</span>'
          : '<span class="badge rounded-pill text-bg-danger">Baru</span>';

        const truncatedMessage = escapeHtml(truncate(item.pesan, 140));
        const email = escapeHtml(item.email);
        const nama = escapeHtml(item.nama);
        const waktu = escapeHtml(item.created_label || '-');

        return `
          <tr data-id="${item._id}">
            <td>${index + 1}</td>
            <td>
              <div class="d-flex flex-column">
                <span class="fw-semibold">${nama}</span>
                <small class="text-muted">${email}</small>
              </div>
            </td>
            <td>
              <div class="d-flex flex-column gap-1">
                <span>${waktu}</span>
                ${statusBadge}
              </div>
            </td>
            <td>
              <div class="text-muted small">${truncatedMessage || '-'}</div>
            </td>
            <td>
              <div class="btn-group btn-group-sm" role="group">
                <button type="button" class="btn btn-outline-primary btnDetailPesan" data-id="${item._id}">
                  <i class="bi bi-eye me-1"></i>Lihat
                </button>
                <button type="button" class="btn btn-outline-danger btnHapusPesan" data-id="${item._id}">
                  <i class="bi bi-trash me-1"></i>Hapus
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    $tableBody.html(rows);
    updateTotalLabel();
    applyBadge(state.unread);
  };

  const setButtonLoading = (button, loading) => {
    if (!button || !button.length) {
      return;
    }
    button.prop('disabled', loading);
    if (loading) {
      button.data('original-text', button.html());
      button.html('<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Memproses...');
    } else {
      const original = button.data('original-text');
      if (original) {
        button.html(original);
      }
    }
  };

  const muatPesan = () => {
    if ($refreshBtn.length) {
      setButtonLoading($refreshBtn, true);
    }

    $.getJSON(buildUrl('/pesan_masuk/data'))
      .done((res) => {
        if (res.status !== 'success') {
          Swal.fire('Gagal', res.message || 'Tidak dapat memuat pesan.', 'error');
          return;
        }
        const data = Array.isArray(res.data) ? res.data : [];
        state.daftar = data;
        state.unread = res.meta?.unread ?? 0;
        renderTable();
      })
      .fail(() => {
        Swal.fire('Gagal', 'Terjadi kesalahan saat memuat pesan.', 'error');
      })
      .always(() => {
        if ($refreshBtn.length) {
          setButtonLoading($refreshBtn, false);
        }
      });
  };

  const hapusPesan = (id) => {
    const pesan = findMessage(id);
    if (!pesan) {
      Swal.fire('Info', 'Pesan tidak ditemukan.', 'info');
      return;
    }

    Swal.fire({
      title: 'Hapus pesan ini?',
      text: 'Pesan yang dihapus tidak dapat dikembalikan.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal'
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }

      $.ajax({
        url: buildUrl(`/pesan_masuk/${id}/hapus`),
        type: 'DELETE'
      })
        .done((res) => {
          if (res.status !== 'success') {
            Swal.fire('Gagal', res.message || 'Pesan gagal dihapus.', 'error');
            return;
          }
          Swal.fire('Berhasil', res.message || 'Pesan telah dihapus.', 'success');
          state.daftar = state.daftar.filter((item) => item._id !== id);
          if (!pesan.dibaca) {
            state.unread = Math.max(state.unread - 1, 0);
          }
          renderTable();
        })
        .fail(() => {
          Swal.fire('Gagal', 'Terjadi kesalahan saat menghapus pesan.', 'error');
        });
    });
  };

  const tandaiDibaca = (id) => {
    const pesan = findMessage(id);
    if (!pesan || pesan.dibaca) {
      return;
    }
    pesan.dibaca = true;
    state.unread = Math.max(state.unread - 1, 0);
    renderTable();
  };

  const bukaDetail = (id) => {
    const pesan = findMessage(id);
    if (!pesan) {
      Swal.fire('Info', 'Pesan tidak ditemukan.', 'info');
      return;
    }

    state.selectedId = id;

    $detailNama.text(pesan.nama || '-');
    $detailEmail.text(pesan.email || '-');
    $detailWaktu.text(pesan.created_label || '-');
    $detailPesan.text(pesan.pesan || '-');

    if (pesan.dibaca) {
      $detailStatus.removeClass('text-bg-danger').addClass('text-bg-success').text('Dibaca');
      $btnMarkReadModal.addClass('d-none');
    } else {
      $detailStatus.removeClass('text-bg-success').addClass('text-bg-danger').text('Baru');
      $btnMarkReadModal.removeClass('d-none');
    }

    showModal();
  };

  $refreshBtn.on('click', () => muatPesan());

  $tableBody.on('click', '.btnDetailPesan', function () {
    const id = $(this).data('id');
    bukaDetail(id);
  });

  $tableBody.on('click', '.btnHapusPesan', function () {
    const id = $(this).data('id');
    hapusPesan(id);
  });

  $modal.on('hidden.bs.modal', () => {
    state.selectedId = null;
    $btnMarkReadModal.removeClass('d-none');
  });

  $btnMarkReadModal.on('click', function () {
    if (!state.selectedId) {
      return;
    }
    const $button = $(this);
    setButtonLoading($button, true);
    $.ajax({
      url: buildUrl(`/pesan_masuk/${state.selectedId}/baca`),
      type: 'POST'
    })
      .done((res) => {
        if (res.status !== 'success') {
          Swal.fire('Gagal', res.message || 'Tidak dapat menandai pesan.', 'error');
          return;
        }
        tandaiDibaca(state.selectedId);
        $detailStatus.removeClass('text-bg-danger').addClass('text-bg-success').text('Dibaca');
        $btnMarkReadModal.addClass('d-none');
        Swal.fire('Berhasil', res.message || 'Pesan ditandai sebagai dibaca.', 'success');
      })
      .fail(() => {
        Swal.fire('Gagal', 'Terjadi kesalahan saat memperbarui status pesan.', 'error');
      })
      .always(() => {
        setButtonLoading($button, false);
      });
  });

  $(document).ready(() => {
    muatPesan();
  });
})(window.jQuery);
