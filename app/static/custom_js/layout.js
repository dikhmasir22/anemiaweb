(function () {
  const STORAGE_KEY = 'sidebar-collapsed';
  const DESKTOP_BREAKPOINT = 992;

  const isDesktop = () => window.innerWidth >= DESKTOP_BREAKPOINT;

  const readStoredCollapsed = () => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch (error) {
      return false;
    }
  };

  const persistCollapsed = (collapsed) => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? 'true' : 'false');
    } catch (error) {
      console.warn('Unable to persist sidebar state', error);
    }
  };

  const syncToggleState = (toggles, active) => {
    toggles.forEach((toggle) => toggle.classList.toggle('is-active', active));
  };

  const updateToggleIconsForMobile = (toggles, isOpen) => {
    toggles.forEach((toggle) => {
      const icon = toggle.querySelector('i.bi');
      if (!icon) {
        return;
      }
      if (isOpen) {
        icon.classList.remove('bi-list');
        icon.classList.add('bi-x-lg');
      } else {
        icon.classList.add('bi-list');
        icon.classList.remove('bi-x-lg');
      }
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    const wrapper = document.getElementById('admin-wrapper');
    const sidebar = document.getElementById('admin-sidebar');
    if (!wrapper || !sidebar) {
      return;
    }

    const toggles = Array.from(document.querySelectorAll('[data-sidebar-toggle]'));
    const backdrop = document.querySelector('[data-sidebar-backdrop]');

    let storedCollapsed = readStoredCollapsed();

    const applyDesktopCollapsed = (collapsed, persist = true) => {
      wrapper.classList.toggle('sidebar-collapsed', collapsed);
      syncToggleState(toggles, collapsed);
      if (persist) {
        storedCollapsed = collapsed;
        persistCollapsed(collapsed);
      }
    };

    const openMobile = () => {
      wrapper.classList.add('sidebar-open');
      document.body.classList.add('sidebar-locked');
    };

    const closeMobile = () => {
      wrapper.classList.remove('sidebar-open');
      document.body.classList.remove('sidebar-locked');
      updateToggleIconsForMobile(toggles, false);
    };

    const toggleMobile = () => {
      const willOpen = !wrapper.classList.contains('sidebar-open');
      if (willOpen) {
        openMobile();
      } else {
        closeMobile();
      }
      updateToggleIconsForMobile(toggles, willOpen);
      syncToggleState(toggles, willOpen);
    };

    const handleToggle = (event) => {
      event.preventDefault();
      if (isDesktop()) {
        const collapsed = !wrapper.classList.contains('sidebar-collapsed');
        applyDesktopCollapsed(collapsed);
      } else {
        toggleMobile();
      }
    };

    toggles.forEach((toggle) => toggle.addEventListener('click', handleToggle));

    backdrop?.addEventListener('click', () => {
      if (!isDesktop()) {
        closeMobile();
        syncToggleState(toggles, false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !isDesktop() && wrapper.classList.contains('sidebar-open')) {
        closeMobile();
        syncToggleState(toggles, false);
      }
    });

    const handleResize = () => {
      if (isDesktop()) {
        closeMobile();
        applyDesktopCollapsed(storedCollapsed, false);
      } else {
        wrapper.classList.remove('sidebar-collapsed');
        updateToggleIconsForMobile(toggles, wrapper.classList.contains('sidebar-open'));
        syncToggleState(toggles, wrapper.classList.contains('sidebar-open'));
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
  });
})();
