(function () {
  const form = document.getElementById('contactForm');
  if (!form) {
    return;
  }

  const alertEl = document.getElementById('contactAlert');
  const alertMessageEl = document.getElementById('contactAlertMessage');
  const submitButton = form.querySelector('#contactSubmit');
  const defaultButtonHtml = submitButton ? submitButton.innerHTML : '';

  const setSubmitting = (isSubmitting) => {
    if (!submitButton) {
      return;
    }
    submitButton.disabled = isSubmitting;
    submitButton.innerHTML = isSubmitting
      ? `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Mengirim...`
      : defaultButtonHtml;
  };

  const hideAlert = () => {
    if (!alertEl) {
      return;
    }
    alertEl.classList.add('d-none');
    alertEl.classList.remove('show', 'alert-success', 'alert-danger');
    if (alertMessageEl) {
      alertMessageEl.textContent = '';
    }
  };

  const showAlert = (type, message) => {
    if (!alertEl) {
      return;
    }
    alertEl.classList.remove('d-none', 'alert-success', 'alert-danger', 'fade');
    alertEl.classList.add(`alert-${type}`, 'show');
    if (alertMessageEl) {
      alertMessageEl.textContent = message;
    }
  };

  const buildPayload = () => {
    const formData = new FormData(form);
    const normalize = (value) => (value ? String(value).trim() : '');
    return {
      nama: normalize(formData.get('nama')),
      email: normalize(formData.get('email')),
      pesan: normalize(formData.get('pesan'))
    };
  };

  const validate = (payload) => {
    if (!payload.nama || !payload.email || !payload.pesan) {
      showAlert('danger', 'Mohon lengkapi semua data yang diperlukan.');
      return false;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email)) {
      showAlert('danger', 'Alamat email tidak valid.');
      return false;
    }
    return true;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    hideAlert();

    const payload = buildPayload();
    if (!validate(payload)) {
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.status !== 'success') {
        const message = result.message || 'Terjadi kesalahan saat mengirim pesan. Coba lagi nanti.';
        showAlert('danger', message);
        return;
      }

      form.reset();
      showAlert('success', result.message || 'Pesan berhasil dikirim.');
    } catch (error) {
      showAlert('danger', 'Tidak dapat menghubungi server. Periksa koneksi internet Anda.');
    } finally {
      setSubmitting(false);
    }
  });
})();
