(function ($) {
  const state = {
    daftar: [],
    mode: 'create',
    editingId: null,
    selectedInstansiId: null
  }

  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : path => (path && typeof path === 'string' && !path.startsWith('/') ? `/${path}` : path)

  const $modal = $('#modalTambahPerawat')
  const $modalLabel = $('#modalTambahPerawatLabel')
  const $btnTambah = $('#btnTambahPerawat')
  const $btnSimpan = $('#btnSimpanPerawat')
  const $form = $('#formPerawat')
  const $nama = $('#nama')
  const $email = $('#email')
  const $password = $('#password')
  const $passwordHint = $('#passwordHint')
  const $instansiSelect = $('#instansi')
  const $instansiBaru = $('#instansi_baru')

  function renderTable () {
    if (!state.daftar.length) {
      $('#dataPerawat').html(
        `<tr><td colspan="6" class="text-center text-muted py-4">Belum ada data perawat</td></tr>`
      )
      return
    }

    const rows = state.daftar
      .map((p, index) => {
        const instansi = p.instansi_nama !== '-' && p.instansi_nama ? p.instansi_nama : '-'
        return `
          <tr>
            <td>${index + 1}</td>
            <td>${p.nama || '-'}</td>
            <td>${p.email || '-'}</td>
            <td>${instansi}</td>
            <td>${p.tanggal || '-'}</td>
            <td>
              <div class="btn-group btn-group-sm" role="group">
                <button type="button" class="btn btn-outline-primary btnEdit" data-id="${p._id}">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="btn btn-outline-danger btnHapus" data-id="${p._id}">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </td>
          </tr>
        `
      })
      .join('')

    $('#dataPerawat').html(rows)
  }

  function muatPerawat () {
    $.ajax({
      url: buildUrl('/data_perawat'),
      method: 'GET'
    })
      .done(res => {
        if (res.status === 'success' && Array.isArray(res.data)) {
          state.daftar = res.data
          renderTable()
        } else {
          Swal.fire('Gagal', res.message || 'Tidak dapat memuat data perawat.', 'error')
        }
      })
      .fail(() => {
        Swal.fire('Gagal', 'Terjadi kesalahan saat memuat data perawat.', 'error')
      })
  }

  function muatInstansi (selectedId) {
    return $.getJSON(buildUrl('/data_instansi'))
      .done(res => {
        if (res.status === 'success' && Array.isArray(res.data)) {
          const options = ['<option value="">-- Pilih Instansi --</option>'].concat(
            res.data.map(i => `<option value="${i._id}">${i.nama_instansi}</option>`)
          )
          $instansiSelect.html(options.join(''))
          if (selectedId) {
            $instansiSelect.val(selectedId)
          }
        } else {
          Swal.fire('Gagal', res.message || 'Tidak dapat memuat instansi.', 'error')
        }
      })
      .fail(() => Swal.fire('Gagal', 'Terjadi kesalahan saat memuat instansi.', 'error'))
  }

  function resetForm () {
    $form[0].reset()
    $('#perawat_id').val('')
    $instansiSelect.val('')
    $instansiBaru.val('')
  }

  function setModeCreate () {
    state.mode = 'create'
    state.editingId = null
    state.selectedInstansiId = null
    resetForm()
    $modalLabel.text('Tambah Perawat Baru')
    $btnSimpan.text('Simpan')
    $password.attr('placeholder', 'Minimal 6 karakter')
    $passwordHint.text('Minimal 6 karakter')
  }

  function setModeEdit (perawat) {
    state.mode = 'edit'
    state.editingId = perawat._id
    state.selectedInstansiId = perawat.instansi_id || null

    resetForm()
    $('#perawat_id').val(perawat._id)
    $nama.val(perawat.nama || '')
    $email.val(perawat.email || '')
    $password.val('')
    $instansiBaru.val('')

    $modalLabel.text('Edit Data Perawat')
    $btnSimpan.text('Perbarui')
    $password.attr('placeholder', 'Kosongkan jika tidak diganti')
    $passwordHint.text('Kosongkan jika tidak ingin mengubah password')
  }

  function cariPerawat (id) {
    return state.daftar.find(item => item._id === id)
  }

  function buildPayload () {
    const nama = $nama.val().trim()
    const email = $email.val().trim().toLowerCase()
    const password = $password.val().trim()
    const instansiId = $instansiSelect.val()
    const instansiNama = instansiId ? $instansiSelect.find('option:selected').text().trim() : ''
    const instansiBaru = $instansiBaru.val().trim()

    return { nama, email, password, instansiId, instansiNama, instansiBaru }
  }

  function validasiData ({ nama, email, password, instansiId, instansiBaru }) {
    if (!nama || !email) {
      Swal.fire('Oops!', 'Nama dan email wajib diisi.', 'warning')
      return false
    }

    if (state.mode === 'create' && !password) {
      Swal.fire('Oops!', 'Password wajib diisi saat menambah perawat.', 'warning')
      return false
    }

    if (!instansiId && !instansiBaru) {
      Swal.fire('Oops!', 'Pilih instansi atau isi instansi baru.', 'warning')
      return false
    }

    return true
  }

  function getModalInstance (getOrCreate = false) {
    const modalApi = window.bootstrap && window.bootstrap.Modal
    if (!modalApi) {
      console.warn('Bootstrap Modal API tidak tersedia di window.')
      return null
    }
    try {
      return getOrCreate ? modalApi.getOrCreateInstance($modal[0]) : modalApi.getInstance($modal[0])
    } catch (error) {
      console.error('Gagal mengakses instance modal:', error)
      return null
    }
  }

  function hideModal () {
    const modal = getModalInstance()
    if (modal) {
      modal.hide()
      return
    }
    if (typeof $modal.modal === 'function') {
      $modal.modal('hide')
    }
  }

  function showModal () {
    const modal = getModalInstance(true)
    if (modal) {
      modal.show()
      return
    }
    if (typeof $modal.modal === 'function') {
      $modal.modal('show')
    }
  }

  function simpanPerawatBaru (payload) {
    $.ajax({
      url: buildUrl('/register'),
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify(payload)
    })
      .done(res => {
        if (res.status === 'success') {
          Swal.fire('Berhasil!', res.message, 'success')
          hideModal()
          muatPerawat()
        } else {
          Swal.fire('Gagal!', res.message || 'Data tidak valid.', 'error')
        }
      })
      .fail(xhr => {
        const message = xhr.responseJSON?.message || 'Terjadi kesalahan di server.'
        Swal.fire('Error!', message, 'error')
      })
  }

  function perbaruiPerawat (payload) {
    $.ajax({
      url: buildUrl(`/update_perawat/${state.editingId}`),
      method: 'PUT',
      contentType: 'application/json',
      data: JSON.stringify(payload)
    })
      .done(res => {
        if (res.status === 'success') {
          Swal.fire('Berhasil!', res.message, 'success')
          hideModal()
          muatPerawat()
        } else {
          Swal.fire('Gagal!', res.message || 'Data tidak valid.', 'error')
        }
      })
      .fail(xhr => {
        const message = xhr.responseJSON?.message || 'Terjadi kesalahan di server.'
        Swal.fire('Error!', message, 'error')
      })
  }

  function prosesSimpan () {
    const payload = buildPayload()
    if (!validasiData(payload)) {
      return
    }

    const lanjut = ({ instansiId, instansiNama }) => {
      const body = {
        nama: payload.nama,
        email: payload.email,
        password: payload.password,
        instansi_id: instansiId,
        instansi_nama: instansiNama
      }

      if (state.mode === 'create') {
        simpanPerawatBaru(body)
      } else {
        if (!body.password) {
          delete body.password
        }
        perbaruiPerawat(body)
      }
    }

    if (payload.instansiBaru) {
      $.ajax({
        url: buildUrl('/tambah_instansi'),
        method: 'POST',
        contentType: 'application/json',
        data: JSON.stringify({ nama_instansi: payload.instansiBaru })
      })
        .done(res => {
          if (res.status === 'success' || res.status === 'exists') {
            lanjut({ instansiId: res.instansi_id, instansiNama: res.nama_instansi })
          } else {
            Swal.fire('Gagal!', res.message || 'Instansi tidak valid.', 'error')
          }
        })
        .fail(xhr => {
          const message = xhr.responseJSON?.message || 'Terjadi kesalahan saat menyimpan instansi.'
          Swal.fire('Error!', message, 'error')
        })
    } else {
      lanjut({ instansiId: payload.instansiId, instansiNama: payload.instansiNama })
    }
  }

  function hapusPerawat (id) {
    Swal.fire({
      title: 'Hapus data perawat?',
      text: 'Data ini tidak dapat dikembalikan.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal'
    }).then(result => {
      if (!result.isConfirmed) {
        return
      }

      $.ajax({
        url: buildUrl(`/hapus_perawat/${id}`),
        method: 'DELETE'
      })
        .done(res => {
          if (res.status === 'success') {
            Swal.fire('Terhapus!', res.message, 'success')
            muatPerawat()
          } else {
            Swal.fire('Gagal!', res.message || 'Data tidak ditemukan.', 'error')
          }
        })
        .fail(() => Swal.fire('Error!', 'Terjadi kesalahan saat menghapus data.', 'error'))
    })
  }

  // Event bindings
  $btnTambah.on('click', () => {
    setModeCreate()
  })

  $btnSimpan.on('click', prosesSimpan)

  $modal.on('show.bs.modal', () => {
    muatInstansi(state.selectedInstansiId)
  })

  $modal.on('hidden.bs.modal', () => {
    setModeCreate()
  })

  $(document).on('click', '.btnEdit', function () {
    const id = $(this).data('id')
    const perawat = cariPerawat(id)
    if (!perawat) {
      Swal.fire('Gagal', 'Data perawat tidak ditemukan.', 'error')
      return
    }

    setModeEdit(perawat)
    showModal()
  })

  $(document).on('click', '.btnHapus', function () {
    const id = $(this).data('id')
    hapusPerawat(id)
  })

  $(document).ready(() => {
    setModeCreate()
    muatPerawat()
  })
})(window.jQuery)
