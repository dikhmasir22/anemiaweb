(function ($) {
    let profileCache = null;

    const $form = $('#formProfile');
    const $avatar = $('#profile-avatar');
    const $name = $('#profile-name');
    const $email = $('#profile-email');
    const $level = $('#profile-level');
    const $summaryInstansi = $('#summary-instansi');
    const $summaryKontak = $('#summary-kontak');
    const $summaryUpdated = $('#summary-updated');
    const $passwordForm = $('#formPassword');
    const $btnResetPassword = $('#btnResetPassword');
    const $passwordLama = $('#password_lama');
    const $passwordBaru = $('#password_baru');
    const $passwordKonfirmasi = $('#password_konfirmasi');

    const FIELDS = ['nama', 'no_hp', 'instansi_nama', 'instansi_alamat', 'instansi_kontak', 'instansi_catatan'];
    const buildUrl = window.withAppPrefix
        ? window.withAppPrefix
        : function (path) {
            if (!path || typeof path !== 'string') {
                return path || '';
            }
            return path.startsWith('/') ? path : `/${path}`;
        };

    function formatUpdated(value) {
        if (!value) {
            return '-';
        }
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            return '-';
        }
        return date.toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    }

    function fillAvatar(nama) {
        const initial = (nama || 'P').trim().charAt(0).toUpperCase() || 'P';
        $avatar.text(initial);
    }

    function populateSummary(data) {
        $name.text(data.nama || '-');
        $email.text(data.email || '-');
        $level.text((data.level || '-').toUpperCase());
        fillAvatar(data.nama);

        const instansi = data.instansi_nama || '-';
        const alamat = data.instansi_alamat ? `, ${data.instansi_alamat}` : '';
        $summaryInstansi.text(`${instansi}${alamat}`);

        const kontakPieces = [];
        if (data.no_hp) kontakPieces.push(data.no_hp);
        if (data.instansi_kontak) kontakPieces.push(data.instansi_kontak);
        $summaryKontak.text(kontakPieces.join(' / ') || '-');

        $summaryUpdated.text(formatUpdated(data.updated_at));
    }

    function populateForm(data) {
        FIELDS.forEach(function (field) {
            $('#' + field).val(data[field] || '');
        });
        populateSummary(data);
        profileCache = data;
    }

    function collectPayload() {
        const payload = {};
        FIELDS.forEach(function (field) {
            payload[field] = $('#' + field).val().trim();
        });
        return payload;
    }

    function fetchProfile() {
        $.getJSON(buildUrl('/profil/data'))
            .done(function (response) {
                if (response.status === 'success' && response.data) {
                    populateForm(response.data);
                } else {
                    Swal.fire('Gagal', response.message || 'Tidak dapat memuat profil.', 'error');
                }
            })
            .fail(function () {
                Swal.fire('Gagal', 'Terjadi kesalahan saat memuat profil.', 'error');
            });
    }

    function saveProfile() {
        const payload = collectPayload();
        $.ajax({
            url: buildUrl('/profil'),
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload),
            dataType: 'json'
        })
            .done(function (response) {
                if (response.status === 'success' && response.data) {
                    populateForm(response.data);
                    Swal.fire('Berhasil', response.message, 'success');
                } else {
                    Swal.fire('Gagal', response.message || 'Profil tidak valid.', 'error');
                }
            })
            .fail(function (xhr) {
                const message = xhr.responseJSON?.message || 'Terjadi kesalahan saat menyimpan profil.';
                Swal.fire('Gagal', message, 'error');
            });
    }

    function resetPasswordForm() {
        $passwordLama.val('');
        $passwordBaru.val('');
        $passwordKonfirmasi.val('');
    }

    function changePassword() {
        const oldPassword = $passwordLama.val().trim();
        const newPassword = $passwordBaru.val().trim();
        const confirmPassword = $passwordKonfirmasi.val().trim();

        if (!oldPassword || !newPassword || !confirmPassword) {
            Swal.fire('Gagal', 'Semua field password wajib diisi.', 'error');
            return;
        }

        if (newPassword !== confirmPassword) {
            Swal.fire('Gagal', 'Konfirmasi password tidak sesuai.', 'error');
            return;
        }

        $.ajax({
            url: buildUrl('/profil/password'),
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                old_password: oldPassword,
                new_password: newPassword,
                confirm_password: confirmPassword
            }),
            dataType: 'json'
        })
            .done(function (response) {
                if (response.status === 'success') {
                    resetPasswordForm();
                    Swal.fire('Berhasil', response.message, 'success');
                } else {
                    Swal.fire('Gagal', response.message || 'Tidak dapat mengubah password.', 'error');
                }
            })
            .fail(function (xhr) {
                const message = xhr.responseJSON?.message || 'Terjadi kesalahan saat mengubah password.';
                Swal.fire('Gagal', message, 'error');
            });
    }

    $form.on('submit', function (event) {
        event.preventDefault();
        saveProfile();
    });

    $('#btnResetProfile').on('click', function (event) {
        event.preventDefault();
        if (profileCache) {
            populateForm(profileCache);
        }
    });

    $passwordForm.on('submit', function (event) {
        event.preventDefault();
        changePassword();
    });

    $btnResetPassword.on('click', function (event) {
        event.preventDefault();
        resetPasswordForm();
    });

    $(document).ready(function () {
        fetchProfile();
    });
})(window.jQuery);
