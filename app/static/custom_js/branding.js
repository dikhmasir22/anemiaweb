(function ($) {
    const $form = $('#formBranding');
    const $updatedAt = $('#branding-updated');
    const $btnReset = $('#btnResetBranding');
    const $btnScrollTop = $('#btnScrollTop');
    const $logoModeRadios = $('input[name="logo_mode"]');
    const $logoModeFields = $('[data-logo-mode]');

    const FIELDS = [
        'logo_text_primary',
        'logo_text_secondary',
        'logo_image_url',
        'logo_image_alt',
        'footer_title',
        'footer_description',
        'footer_social_facebook',
        'footer_social_instagram',
        'footer_social_youtube',
        'footer_contact_address',
        'footer_contact_email',
        'footer_contact_phone',
        'footer_support_title',
        'footer_support_description',
        'footer_support_button_text',
        'footer_support_button_url',
        'footer_copyright'
    ];

    const buildUrl = window.withAppPrefix
        ? window.withAppPrefix
        : function (path) {
            if (!path || typeof path !== 'string') {
                return path || '';
            }
            return path.startsWith('/') ? path : `/${path}`;
        };

    let cache = null;

    function formatUpdated(value) {
        if (!value) {
            return '-';
        }
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            return '-';
        }
        return date.toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function toggleLogoFields(mode) {
        const targetMode = mode === 'image' ? 'image' : 'text';
        $logoModeFields.each(function () {
            const $field = $(this);
            const fieldMode = $field.data('logo-mode');
            if (fieldMode === targetMode) {
                $field.removeClass('d-none');
            } else {
                $field.addClass('d-none');
            }
        });
    }

    function populateForm(settings) {
        if (!settings) {
            return;
        }

        const mode = settings.logo_mode === 'image' ? 'image' : 'text';
        $logoModeRadios.filter(`[value="${mode}"]`).prop('checked', true);
        toggleLogoFields(mode);

        FIELDS.forEach(function (field) {
            const value = settings[field] != null ? settings[field] : '';
            const $input = $('#' + field);
            if ($input.is('textarea')) {
                $input.val(value);
            } else {
                $input.val(value);
            }
        });

        cache = $.extend(true, {}, settings);
    }

    function updateMeta(updatedAt) {
        $updatedAt.text(formatUpdated(updatedAt));
    }

    function collectPayload() {
        const payload = {};
        const mode = $logoModeRadios.filter(':checked').val() || 'text';
        payload.logo_mode = mode === 'image' ? 'image' : 'text';

        FIELDS.forEach(function (field) {
            const $input = $('#' + field);
            if ($input.length === 0) {
                return;
            }
            payload[field] = ($input.val() || '').toString().trim();
        });

        return payload;
    }

    function fetchBranding() {
        $.getJSON(buildUrl('/branding/data'))
            .done(function (response) {
                if (response.status === 'success' && response.data && response.data.settings) {
                    populateForm(response.data.settings);
                    updateMeta(response.data.updated_at);
                } else {
                    Swal.fire('Gagal', response.message || 'Tidak dapat memuat pengaturan branding.', 'error');
                }
            })
            .fail(function () {
                Swal.fire('Gagal', 'Terjadi kesalahan saat memuat pengaturan branding.', 'error');
            });
    }

    function saveBranding() {
        const payload = collectPayload();
        $.ajax({
            url: buildUrl('/branding'),
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload),
            dataType: 'json'
        })
            .done(function (response) {
                if (response.status === 'success' && response.data && response.data.settings) {
                    populateForm(response.data.settings);
                    updateMeta(response.data.updated_at);
                    Swal.fire('Berhasil', response.message, 'success');
                } else {
                    Swal.fire('Gagal', response.message || 'Pengaturan branding tidak valid.', 'error');
                }
            })
            .fail(function (xhr) {
                const message = xhr.responseJSON?.message || 'Terjadi kesalahan saat menyimpan pengaturan branding.';
                Swal.fire('Gagal', message, 'error');
            });
    }

    $form.on('submit', function (event) {
        event.preventDefault();
        saveBranding();
    });

    $btnReset.on('click', function (event) {
        event.preventDefault();
        if (cache) {
            populateForm(cache);
        }
    });

    $logoModeRadios.on('change', function () {
        const mode = $(this).val();
        toggleLogoFields(mode);
    });

    $btnScrollTop.on('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $(document).ready(function () {
        fetchBranding();
    });
})(window.jQuery);
