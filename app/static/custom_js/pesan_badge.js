(function (window, document) {
  const buildUrl = window.withAppPrefix
    ? window.withAppPrefix
    : (path) => (path && typeof path === 'string' && !path.startsWith('/') ? `/${path}` : path || '');

  const BADGE_ID = 'messageBadge';
  const ICON_ID = 'messageIcon';
  const REFRESH_INTERVAL = 60000;

  const applyCount = (count) => {
    const badge = document.getElementById(BADGE_ID);
    const icon = document.getElementById(ICON_ID);
    if (!badge) {
      return;
    }

    if (count > 0) {
      badge.textContent = count;
      badge.classList.remove('d-none');
      badge.setAttribute('aria-hidden', 'false');
      icon && icon.classList.add('text-danger');
      icon && icon.classList.add('bi-envelope-fill');
      icon && icon.classList.remove('bi-envelope');
    } else {
      badge.classList.add('d-none');
      badge.setAttribute('aria-hidden', 'true');
      icon && icon.classList.remove('text-danger');
      icon && icon.classList.add('bi-envelope');
      icon && icon.classList.remove('bi-envelope-fill');
    }
  };

  const fetchUnreadCount = async () => {
    const url = buildUrl('/pesan_masuk/unread_count');
    try {
      const response = await fetch(url, {
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch');
      }
      const result = await response.json();
      const count = result?.data?.unread ?? 0;
      applyCount(count);
      return count;
    } catch (error) {
      // Silently ignore errors and keep badge hidden on failures.
      applyCount(0);
      return 0;
    }
  };

  const init = () => {
    if (!document.getElementById(BADGE_ID)) {
      return;
    }

    const fetchAndSchedule = () => {
      fetchUnreadCount();
    };

    fetchAndSchedule();
    window.refreshMessageBadge = fetchUnreadCount;
    window.setInterval(fetchAndSchedule, REFRESH_INTERVAL);
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.body.classList.contains('admin-layout')) {
      return;
    }
    init();
  });
})(window, document);
