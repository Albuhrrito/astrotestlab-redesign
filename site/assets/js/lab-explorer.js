// 3D lab on the Deployable Lab page: station buttons, the 3D view and the detail panel stay in step.
const box = document.querySelector('[data-lab3d]');
if (box) {
  const host = box.querySelector('[data-scene]'), info = box.querySelector('[data-lab-info]'), btns = [...box.querySelectorAll('[data-lab-pick]')];
  const pick = (id, tell = true) => {
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.labPick === id)));
    const card = document.getElementById('module-' + id);
    if (card) { info.innerHTML = ''; const h = document.createElement('h3'); h.className = 'h4'; h.textContent = card.querySelector('h4').textContent; info.append(h, card.querySelector('ul').cloneNode(true)); info.classList.toggle('is-addon', card.classList.contains('module--addon')); }
    if (tell) host.dispatchEvent(new CustomEvent('lab:select', { detail: id === 'cobot' ? '' : id }));
  };
  btns.forEach((b) => {
    b.addEventListener('click', () => pick(b.dataset.labPick));
    b.addEventListener('pointerenter', () => host.dispatchEvent(new CustomEvent('lab:hover', { detail: b.dataset.labPick })));
    b.addEventListener('pointerleave', () => host.dispatchEvent(new CustomEvent('lab:hover', { detail: '' })));
  });
  host.addEventListener('lab:pick', (e) => pick(e.detail, false));
  pick('cobot', false);
}
