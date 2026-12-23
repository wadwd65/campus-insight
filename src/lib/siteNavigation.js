/** Only page names and circle IDs are remembered; invitations stay in memory. */
export function readSiteRoute(hash = '') {
  const match = /^#\/join\/([A-Za-z0-9_-]{12,100})$/.exec(hash);
  if (match) return { stage: 'circles', invite: match[1] };
  const stage = hash.replace(/^#\//, '');
  return { stage: ['circles', 'upload', 'map', 'story', 'day'].includes(stage) ? stage : 'entry', invite: '' };
}
// WorkBuddy checks its public share code before the app can read the hash.
// Build both copy options from the same page and omit all other parameters.
export function isWorkBuddySite(url) {
  return url.protocol === 'https:' && /^[a-z0-9-]+\.app\.workbuddy\.host$/.test(url.host);
}
export function invitationEntry(href) {
  const url = new URL(href);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('当前地址不能生成邀请链接');
  const codes = url.searchParams.getAll('sharecode');
  url.username = '';
  url.password = '';
  url.search = '';
  url.hash = '';
  if (isWorkBuddySite(url) && codes.length === 1 && /^[A-Za-z0-9_-]+$/.test(codes[0])) {
    url.searchParams.set('sharecode', codes[0]);
  }
  return url.href;
}
// Only a validated WorkBuddy share code can accompany a campus link.
// Never copy invitations, arbitrary query strings or form data to a map.
export function campusUrl(base='/', scene='', href=globalThis.location?.href) {
  let query = '';
  if (href && /^https?:/.test(href)) query = new URL(invitationEntry(href)).search;
  const visit = /^[a-z0-9-]+$/.test(scene) ? '#visit=' + scene : '';
  return (base || '/') + 'map/校园地图-3D实景.html' + query + visit;
}

export function invitationLink(token, href) {
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(token)) throw new Error('邀请码格式不正确');
  return `${invitationEntry(href)}#/join/${token}`;
}
export function initialScene() {
  if (typeof window === 'undefined') return 'intro';
  try {
    if (window.location.hash === '#/from-campus') {
      try { window.sessionStorage.setItem('campus:intro-seen','1'); } catch { /* tab storage is optional */ }
      return 'hub';
    }
    return readSiteRoute(window.location.hash).stage !== 'entry' || window.sessionStorage.getItem('campus:intro-seen') === '1' ? 'hub' : 'intro';
  } catch { return 'intro'; }
}
export function chooseCircle(circles, remembered) {
  return circles.find(c => c.id === remembered)?.id || circles[0]?.id || null;
}
export function filterCircleMembers(members, query, state = 'all') {
  const term = query.trim().toLocaleLowerCase();
  return members.filter(m => (!term || m.displayName.toLocaleLowerCase().includes(term)) && (state === 'all' || Boolean(m.submission) === (state === 'submitted')));
}
