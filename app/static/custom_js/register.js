$(document).ready(function () {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : function (path) {
        if (!path || typeof path !== 'string') {
          return path || '';
        }
        return path.startsWith('/') ? path : `/${path}`;
      };
  $('#formRegisterPerawat').on('submit', function (e) {
    e.preventDefault()

    let nama = $('#namaPerawat').val().trim()
    let email = $('#emailDaftar').val().trim()
    let pass = $('#passwordDaftar').val().trim()
    let konfirm = $('#konfirmasiPassword').val().trim()

    if (!nama || !email || !pass || !konfirm) {
      Swal.fire({
        icon: 'warning',
        title: 'Lengkapi Data',
        text: 'Semua field wajib diisi!'
      })
      return
    }

    if (pass !== konfirm) {
      Swal.fire({
        icon: 'error',
        title: 'Kata Sandi Tidak Cocok',
        text: 'Silakan periksa kembali.'
      })
      return
    }

    let tombol = $(this).find("button[type='submit']")
    tombol
      .prop('disabled', true)
      .html('<i class="bi bi-arrow-repeat spin me-1"></i> Memproses...')

    $.ajax({
      url: buildUrl('/register'),
      type: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ nama: nama, email: email, password: pass }),
      success: function (res) {
        if (res.status === 'success') {
          Swal.fire({
            icon: 'success',
            title: 'Pendaftaran Berhasil',
            text: 'Silakan login menggunakan akun anda.',
            timer: 2000,
            showConfirmButton: false
          })
          $('#modalRegisterPerawat').modal('hide')
          $('#modalLoginPerawat').modal('show')
          $('#formRegisterPerawat')[0].reset()
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Gagal',
            text: res.message || 'Email sudah terdaftar.'
          })
        }
      },
      error: function () {
        Swal.fire({
          icon: 'error',
          title: 'Server Error',
          text: 'Terjadi kesalahan server.'
        })
      },
      complete: function () {
        tombol
          .prop('disabled', false)
          .html('<i class="bi bi-person-check me-1"></i> Daftar')
      }
    })
  })
})
