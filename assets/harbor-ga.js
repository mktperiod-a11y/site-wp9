'use strict';
// GA4 for the production domain only. Event values come from fixed data-ga-* attributes.
(() => {
  const tag = document.currentScript;
  const id = tag && tag.dataset.gaId;
  if (!id || location.hostname !== 'w2p.kr') return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', id);
  const lib = document.createElement('script');
  lib.async = true;
  lib.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(lib);
  let lastTab = null;
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const go = target.closest('[data-ga-service]');
    if (go) {
      const params = { service: go.dataset.gaService, placement: go.dataset.gaPlacement, link_type: go.dataset.gaLink };
      if (go.dataset.gaRank) params.rank = Number(go.dataset.gaRank);
      gtag('event', 'go_service', params);
      return;
    }
    const detail = target.closest('[data-ga-detail]');
    if (detail) {
      const params = { service: detail.dataset.gaDetail, placement: detail.dataset.gaPlacement };
      if (detail.dataset.gaRow) params.row = Number(detail.dataset.gaRow);
      gtag('event', 'select_service', params);
      return;
    }
    const section = target.closest('[data-ga-section]');
    if (section) {
      lastTab = { area: 'home_' + section.dataset.gaSection, at: Date.now() };
      gtag('event', 'select_section', { section: section.dataset.gaSection, nav_from: section.dataset.gaNavFrom });
    }
  });
  // view_area: once per page load, after an area stays in the upper 70% of the screen for 1 second.
  // via=tab when a tab/button for that area was pressed within 4 seconds, otherwise scroll.
  const watchAreas = () => {
    const areas = document.querySelectorAll('[data-ga-area]');
    if (!areas.length || !('IntersectionObserver' in window)) return;
    const timers = new Map();
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        if (!entry.isIntersecting) { clearTimeout(timers.get(el)); timers.delete(el); return; }
        if (timers.has(el)) return;
        timers.set(el, setTimeout(() => {
          seen.unobserve(el);
          timers.delete(el);
          const area = el.dataset.gaArea;
          const via = lastTab && lastTab.area === area && Date.now() - lastTab.at < 4000 ? 'tab' : 'scroll';
          gtag('event', 'view_area', { area, via });
        }, 1000));
      });
    }, { rootMargin: '0px 0px -30% 0px' });
    areas.forEach((el) => seen.observe(el));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchAreas); else watchAreas();
  document.addEventListener('toggle', (event) => {
    const box = event.target;
    if (box instanceof HTMLDetailsElement && box.open && box.dataset.gaFaq) gtag('event', 'faq_open', { faq: box.dataset.gaFaq });
  }, true);
})();
