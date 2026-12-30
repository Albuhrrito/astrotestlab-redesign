// PostHog, self-hosted and cookieless. Runs only when the build has a project key.
// Sends page views, page leaves, web vitals, the rough place once per visit and the named events below. Automatic click capture and session
// replay stay off, and nothing typed into the quote form is ever passed here.
import posthog from '../../vendor/posthog-1.467.17.slim.js';

const d = document.documentElement.dataset;
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
if (d.ph && !local) {
  posthog.init(d.ph, {
    api_host: d.phHost, defaults: '2025-05-24',
    cookieless_mode: 'always', person_profiles: 'never', respect_dnt: true,
    capture_pageview: true, capture_pageleave: true, capture_performance: { web_vitals: false },
    autocapture: false, rageclick: false, capture_dead_clicks: false, capture_heatmaps: false, capture_exceptions: false,
    disable_session_recording: true, disable_surveys: true, advanced_disable_flags: true, disable_external_dependency_loading: true,
  });
}
const send = (name, props = {}) => { if (d.ph && !local) posthog.capture(name, props, { transport: 'sendBeacon' }); };

// Once per visit, record the rough place (city, region, country) for the traffic globe. See worker/place.js.
const arriving = () => { try { return new URL(document.referrer).hostname !== location.hostname; } catch { return true; } };
if (d.ph && !local && navigator.doNotTrack !== '1' && arriving()) fetch('/api/place').then((r) => (r.status === 200 ? r.json() : null)).then((p) => { if (p) send('visitor_place', p); }).catch(() => {});

window.addEventListener('astro:track', (e) => send(e.detail.name, e.detail.props));
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href], [data-track]'); if (!a) return;
  const href = a.getAttribute('href') || '';
  if (a.classList.contains("qt-opt")) return; // counted as quote_email_opened
  if (a.dataset.track) send(a.dataset.track);
  else if (/astrocoolinglab\.com/.test(href)) send('chill_opened');
  else if (href.startsWith('mailto:')) send('contact_clicked', { label: a.textContent.trim().slice(0, 40), page: location.pathname });
  const p = a.closest('[data-fork-panel]'); if (p) send('path_chosen', { path: p.dataset.forkPanel });
}, true);
