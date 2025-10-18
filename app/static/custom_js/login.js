$(document).ready(function () {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : function (path) {
        if (!path || typeof path !== 'string') {
          return path || '';
        }
        return path.startsWith('/') ? path : `/${path}`;
      };

  $('#formLoginPerawat').on('submit', function (e) {
    e.preventDefault()

    let email = $('#emailPerawat').val().trim()
    let password = $('#passwordPerawat').val().trim()

    if (email === '' || password === '') {
      Swal.fire({
        icon: 'warning',
        title: 'Lengkapi Data',
        text: 'Email dan kata sandi wajib diisi!',
        confirmButtonColor: '#3085d6',
        confirmButtonText: 'OK'
      })
      return
    }

    // Tombol loading
    let tombol = $(this).find("button[type='submit']")
    tombol
      .prop('disabled', true)
      .html('<i class="bi bi-arrow-repeat spin me-1"></i> Memproses...')

    $.ajax({
      url: buildUrl('/login'),
      type: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({
        email: email,
        password: password
      }),
      success: function (res) {
        if (res.status === 'success') {
          Swal.fire({
            icon: 'success',
            title: 'Login Berhasil!',
            text: 'Selamat datang kembali.',
            showConfirmButton: false,
            timer: 1500
          })
          setTimeout(() => {
            window.location.href = buildUrl('/dashboard')
          }, 1500)
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Login Gagal',
            text: res.message || 'Email atau kata sandi salah.',
            confirmButtonColor: '#d33',
            confirmButtonText: 'Coba Lagi'
          })
        }
      },
      error: function (xhr, status, error) {
        Swal.fire({
          icon: 'error',
          title: 'Kesalahan Server',
          text: 'Terjadi kesalahan pada server. Coba lagi nanti.',
          confirmButtonColor: '#d33'
        })
      },
      complete: function () {
        tombol
          .prop('disabled', false)
          .html('<i class="bi bi-box-arrow-in-right me-1"></i> Masuk')
      }
    })
  })
})
