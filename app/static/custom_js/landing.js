;(function ($) {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : path => (path.startsWith('/') ? path : `/${path}`)
  const $form = $('#formLanding')
  const $updated = $('#landing-updated')

  const BASE_FIELDS = [
    'hero_badge',
    'hero_title',
    'hero_description',
    'hero_primary_text',
    'hero_primary_link',
    'hero_secondary_text',
    'hero_secondary_link',
    'hero_highlight_title',
    'hero_highlight_description',
    'about_badge',
    'about_title',
    'about_description',
    'about_feature_1_title',
    'about_feature_1_description',
    'about_feature_2_title',
    'about_feature_2_description',
    'articles_badge',
    'articles_title',
    'articles_subtitle',
    'contact_badge',
    'contact_title',
    'contact_description',
    'contact_phone',
    'contact_email',
    'contact_address',
    'cta_title',
    'cta_description'
  ]
  const IMAGE_FIELDS = ['hero_image', 'about_image']
  const STAT_TOTAL = 4

  function buildStaticUrl (path) {
    if (!path) {
      return ''
    }
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) {
      return path
    }
    return `/static/${path.replace(/^\/+/, '')}`
  }

  function setInput (id, value) {
    const $el = $('#' + id)
    if (!$el.length) {
      return
    }
    $el.val(value || '')
  }

  function setImageField (field, path, url) {
    const value = (path || '').trim()
    setInput(field, value)
    const $preview = $('#preview-' + field)
    if (!$preview.length) {
      return
    }
    const placeholder = $preview.data('placeholder') || ''
    const finalUrl = url || buildStaticUrl(value) || placeholder
    if (finalUrl) {
      $preview.attr('src', finalUrl).removeClass('d-none')
    } else {
      $preview.addClass('d-none')
    }
  }

  function formatIsoToLocale (value) {
    if (!value) {
      return '-'
    }
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      return '-'
    }
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  function populateStats (stats) {
    const list = Array.isArray(stats) ? stats : []
    for (let i = 0; i < STAT_TOTAL; i += 1) {
      const item = list[i] || {}
      setInput(`stat_${i}_title`, item.title || '')
      setInput(`stat_${i}_description`, item.description || '')
    }
  }

  function populateForm (content, updatedAt) {
    BASE_FIELDS.forEach(function (field) {
      setInput(field, content[field])
    })
    IMAGE_FIELDS.forEach(function (field) {
      setImageField(field, content[field])
    })
    populateStats(content.stats_items)
    $updated.text(updatedAt ? formatIsoToLocale(updatedAt) : '-')
  }

  function collectStats () {
    const stats = []
    for (let i = 0; i < STAT_TOTAL; i += 1) {
      const title = $(`#stat_${i}_title`).val().trim()
      const description = $(`#stat_${i}_description`).val().trim()
      if (title || description) {
        stats.push({ title, description })
      }
    }
    return stats
  }

  function collectPayload () {
    const payload = {}
    BASE_FIELDS.forEach(function (field) {
      const value = $('#' + field).val()
      payload[field] = typeof value === 'string' ? value.trim() : value
    })
    IMAGE_FIELDS.forEach(function (field) {
      payload[field] = $('#' + field).val()
    })
    const stats = collectStats()
    if (stats.length) {
      payload.stats_items = stats
    }
    return payload
  }

  function bindImageInputs () {
    IMAGE_FIELDS.forEach(function (field) {
      const $input = $('#' + field)
      if (!$input.length) {
        return
      }
      $input.on('input change', function () {
        const value = $(this).val()
        setImageField(field, value)
      })
    })
  }

  function fetchContent () {
    $.getJSON(buildUrl('/konten_landing/data'))
      .done(function (response) {
        if (response.status === 'success' && response.data) {
          const data = response.data
          populateForm(data.content, data.updated_at)
        } else {
          Swal.fire(
            'Gagal',
            response.message || 'Tidak dapat memuat konten landing page.',
            'error'
          )
        }
      })
      .fail(function () {
        Swal.fire(
          'Gagal',
          'Terjadi kesalahan saat memuat konten landing page.',
          'error'
        )
      })
  }

  function submitForm () {
    const payload = collectPayload()

    $.ajax({
      url: buildUrl('/konten_landing'),
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify(payload),
      dataType: 'json'
    })
      .done(function (response) {
        if (response.status === 'success') {
          const data = response.data || {}
          populateForm(data.content || payload, data.updated_at)
          Swal.fire('Berhasil', response.message, 'success')
        } else {
          Swal.fire('Gagal', response.message || 'Konten tidak valid.', 'error')
        }
      })
      .fail(function (xhr) {
        const message =
          xhr.responseJSON?.message ||
          'Terjadi kesalahan saat menyimpan konten.'
        Swal.fire('Gagal', message, 'error')
      })
  }

  $form.on('submit', function (event) {
    event.preventDefault()
    submitForm()
  })

  $(document).ready(function () {
    bindImageInputs()
    fetchContent()
  })
})(window.jQuery)
