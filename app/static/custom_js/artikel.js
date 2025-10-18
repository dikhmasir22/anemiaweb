;(function ($, bootstrap) {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : path => (path.startsWith('/') ? path : `/${path}`)

  if (!bootstrap) {
    console.error('Bootstrap modal dependency not found.')
  }

  const state = {
    daftar: [],
    mode: 'create',
    currentId: null,
    manualSlug: false
  }

  const $modal = $('#modalArtikel')
  const $form = $('#formArtikel')
  const $list = $('#daftarArtikel')
  const $total = $('#artikel-total')
  const $search = $('#pencarianArtikel')
  const $preview = $('#preview-gambar')
  const $imageInput = $('#gambar')
  const IMAGE_PLACEHOLDER = $preview.data('placeholder') || ''

  function formatDate (date) {
    if (!date) {
      return '-'
    }
    return new Date(date).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  }

  function buildImageUrl (path) {
    if (!path) {
      return ''
    }
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) {
      return path
    }
    return `/static/${path.replace(/^\/+/, '')}`
  }

  function setPreviewImage (path) {
    const url = buildImageUrl(path) || IMAGE_PLACEHOLDER
    if (url) {
      $preview.attr('src', url).removeClass('d-none')
    } else {
      $preview.addClass('d-none')
    }
  }

  function slugify (value) {
    return (value || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  }

  function updateTotal () {
    $total.text(state.daftar.length)
  }

  function renderEmpty (message) {
    return `<div class="text-center py-5 text-muted">${message}</div>`
  }

  function renderCard (item) {
    const coverUrl =
      item.gambar_url || buildImageUrl(item.gambar) || IMAGE_PLACEHOLDER
    const tanggal = item.tanggal_label || formatDate(item.tanggal)
    const ringkasan = (item.ringkasan || '').replace(/\n+/g, ' ')
    const cover = coverUrl
      ? `<img src="${coverUrl}" alt="${item.judul}" class="artikel-cover me-3">`
      : `<div class="artikel-cover me-3 d-flex align-items-center justify-content-center text-secondary"><i class="bi bi-image"></i></div>`

    return `
            <div class="d-flex align-items-center justify-content-between p-3 rounded-4 border bg-white shadow-sm artikel-item" data-id="${
              item._id
            }">
                <div class="d-flex align-items-center">
                    ${cover}
                    <div>
                        <h5 class="fw-semibold mb-1">${item.judul}</h5>
                        <small class="text-secondary d-block mb-1">${tanggal}</small>
                        <small class="text-muted">${ringkasan.substring(
                          0,
                          120
                        )}${ringkasan.length >= 120 ? '…' : ''}</small>
                    </div>
                </div>
                <div class="btn-group">
                    <button class="btn btn-outline-primary btn-sm btnEdit" data-id="${
                      item._id
                    }"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-outline-danger btn-sm btnDelete" data-id="${
                      item._id
                    }"><i class="bi bi-trash"></i></button>
                </div>
            </div>
        `
  }

  function renderList (items) {
    if (!items.length) {
      $list.html(
        renderEmpty(
          'Belum ada artikel, klik tombol tambah untuk membuat artikel baru.'
        )
      )
      updateTotal()
      return
    }

    const html = items.map(renderCard).join('')
    $list.html(html)
    updateTotal()
  }

  function filterList (keyword) {
    keyword = (keyword || '').toLowerCase()
    if (!keyword) {
      return state.daftar
    }
    return state.daftar.filter(function (item) {
      return [item.judul, item.slug, item.ringkasan]
        .filter(Boolean)
        .some(function (field) {
          return field.toLowerCase().includes(keyword)
        })
    })
  }

  function fetchData () {
    $.ajax({
      url: buildUrl('/admin/artikel/data'),
      method: 'GET',
      dataType: 'json'
    })
      .done(function (response) {
        if (response.status === 'success') {
          state.daftar = response.data || []
          renderList(filterList($search.val()))
        } else {
          Swal.fire(
            'Gagal',
            response.message || 'Tidak dapat memuat artikel.',
            'error'
          )
        }
      })
      .fail(function () {
        Swal.fire('Gagal', 'Terjadi kesalahan saat memuat artikel.', 'error')
      })
  }

  function resetForm () {
    state.mode = 'create'
    state.currentId = null
    state.manualSlug = false
    $form[0].reset()
    $imageInput.val('')
    setPreviewImage('')
    $('#modalArtikelLabel').text('Tambah Artikel')
    $('#btnSimpanArtikel').text('Simpan Artikel')
  }

  function fillForm (item) {
    $('#artikelId').val(item._id)
    $('#judul').val(item.judul || '')
    $('#slug').val(item.slug || '')
    $('#tanggal').val(item.tanggal || '')
    $('#isi').val(item.isi || '')
    $imageInput.val(item.gambar || '')
    setPreviewImage(item.gambar || item.gambar_url || '')
    state.manualSlug = true
  }

  function collectFormData () {
    return {
      judul: $('#judul').val().trim(),
      slug: $('#slug').val().trim(),
      tanggal: $('#tanggal').val(),
      isi: $('#isi').val().trim(),
      gambar: $imageInput.val().trim()
    }
  }

  function saveData () {
    const data = collectFormData()
    const url =
      state.mode === 'create'
        ? '/admin/artikel'
        : `/admin/artikel/${state.currentId}`
    const method = state.mode === 'create' ? 'POST' : 'PUT'

    $.ajax({
      url,
      method,
      contentType: 'application/json',
      data: JSON.stringify(data),
      dataType: 'json'
    })
      .done(function (response) {
        if (response.status === 'success') {
          Swal.fire('Berhasil', response.message, 'success')
          if (bootstrap && bootstrap.Modal) {
            const modal = bootstrap.Modal.getInstance($modal[0])
            if (modal) {
              modal.hide()
            }
          } else {
            $modal.modal('hide')
          }
          resetForm()
          fetchData()
        } else {
          Swal.fire('Gagal', response.message || 'Data tidak valid.', 'error')
        }
      })
      .fail(function (xhr) {
        const message =
          xhr.responseJSON?.message ||
          'Terjadi kesalahan saat menyimpan artikel.'
        Swal.fire('Gagal', message, 'error')
      })
  }

  function deleteData (id) {
    Swal.fire({
      title: 'Hapus artikel?',
      text: 'Artikel yang dihapus tidak dapat dikembalikan.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Ya, hapus'
    }).then(function (result) {
      if (!result.isConfirmed) {
        return
      }

      $.ajax({
        url: `/admin/artikel/${id}`,
        method: 'DELETE',
        dataType: 'json'
      })
        .done(function (response) {
          if (response.status === 'success') {
            Swal.fire('Terhapus', response.message, 'success')
            fetchData()
          } else {
            Swal.fire(
              'Gagal',
              response.message || 'Artikel tidak ditemukan.',
              'error'
            )
          }
        })
        .fail(function () {
          Swal.fire(
            'Gagal',
            'Terjadi kesalahan saat menghapus artikel.',
            'error'
          )
        })
    })
  }

  function bindImageInput () {
    $imageInput.on('input change', function () {
      const value = $(this).val()
      setPreviewImage(value)
    })
  }

  $form.on('submit', function (event) {
    event.preventDefault()
    saveData()
  })

  $modal.on('hidden.bs.modal', function () {
    resetForm()
  })

  $('#btnTambahArtikel').on('click', function () {
    resetForm()
    if (bootstrap && bootstrap.Modal) {
      const modal = bootstrap.Modal.getOrCreateInstance($modal[0])
      modal.show()
    } else {
      $modal.modal('show')
    }
  })

  $search.on('input', function () {
    renderList(filterList($(this).val()))
  })

  $('#judul').on('input', function () {
    if (!state.manualSlug || !$('#slug').val()) {
      const generated = slugify($(this).val())
      $('#slug').val(generated)
    }
  })

  $('#slug').on('input', function () {
    state.manualSlug = $(this).val().length > 0
  })

  $list.on('click', '.btnEdit', function () {
    const id = $(this).data('id')
    const artikel = state.daftar.find(function (item) {
      return item._id === id
    })
    if (!artikel) {
      Swal.fire('Gagal', 'Artikel tidak ditemukan.', 'error')
      return
    }
    state.mode = 'edit'
    state.currentId = id
    $('#modalArtikelLabel').text('Edit Artikel')
    $('#btnSimpanArtikel').text('Perbarui Artikel')
    fillForm(artikel)
    if (bootstrap && bootstrap.Modal) {
      const modal = bootstrap.Modal.getOrCreateInstance($modal[0])
      modal.show()
    } else {
      $modal.modal('show')
    }
  })

  $list.on('click', '.btnDelete', function () {
    const id = $(this).data('id')
    deleteData(id)
  })

  $(document).ready(function () {
    bindImageInput()
    resetForm()
    fetchData()
  })
})(window.jQuery, window.bootstrap)
