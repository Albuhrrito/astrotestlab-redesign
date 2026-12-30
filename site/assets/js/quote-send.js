// The email step. A web page cannot attach a file to an email app's compose window, so each choice does the most its
// app allows: a draft file and the share sheet carry the PDF, the rest open addressed and filled in, ready for the saved PDF.
import { money } from './quote-core.js';

export function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** The whole quote as plain text. short drops the test details so the link stays within what email apps accept. */
export function bodyText({ cfg, q, st, details, ...d }, short) {
  const amt = (n) => (q.custom ? 'to be quoted' : money(n)), L = ['Hello ASTRO,', '', 'Please approve the attached quote.', '',
    `Quote ID: ${st.id}`, `Name: ${d.name}`, `Company: ${d.company}`, `Email: ${d.email}`, `Material: ${d.material} (${d.materialType})`, `Specimen dimensions: ${d.dims}`, ''];
  if (!short) {
    q.prepLines.forEach((l) => L.push(`${l.name}: ${l.qty} x ${money(l.price)} = ${amt(l.total)}`));
    q.lines.forEach((l) => { L.push(`${l.name}: ${l.qty}${q.custom ? '' : ` x ${money(l.price)} = ${money(l.total)}`}`); l.sub.forEach((s) => L.push(`  ${s.name}: ${amt(s.total)}`)); });
    L.push('');
  }
  L.push(`Prep: ${amt(q.prep)}`, `Tests: ${amt(q.tests)}`, ...(q.hours ? [`Extra fatigue hours: ${amt(q.hours)}`] : []), `Reporting fee: ${amt(q.fee)}`, ...(q.raw ? [`Raw data: ${amt(q.raw)}`] : []),
    `Total: ${q.custom ? 'custom quote' : money(q.total)}`, '', ...(d.expedite ? ['Faster turnaround requested.'] : []), ...(d.notes && !short ? [`Notes: ${d.notes}`] : []), `The full quote is in ${st.id}.pdf.`);
  return L.join('\n');
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/.{76}/g, '$&\r\n'); };
/** An unsent email file. Opened in desktop Outlook or Thunderbird it becomes a draft with To, text and PDF in place. */
export async function draftFile(to, subject, text, blob, file) {
  const B = 'astro-quote-' + Date.now().toString(36);
  return new Blob([[`To: ${to}`, `Subject: ${subject}`, 'X-Unsent: 1', 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${B}"`, '',
    `--${B}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(new TextEncoder().encode(text)),
    `--${B}`, `Content-Type: application/pdf; name="${file}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${file}"`, '', b64(new Uint8Array(await blob.arrayBuffer())),
    `--${B}--`, ''].join('\r\n')], { type: 'message/rfc822' });
}

export function links(to, subject, data) {
  const enc = encodeURIComponent; let text = bodyText(data); if (enc(text).length > 1500) text = bodyText(data, true);
  return {
    app: `mailto:${to}?subject=${enc(subject)}&body=${enc(text.replace(/\n/g, '\r\n'))}`,
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(text)}`,
    outlook: `https://outlook.office.com/mail/deeplink/compose?to=${enc(to)}&subject=${enc(subject)}&body=${enc(text)}`,
  };
}

export function openSend(dlg, data, blob, file, track) {
  const to = data.cfg.contactEmail, subject = `Quote request ${data.st.id}`, url = links(to, subject, data), pdf = new File([blob], file, { type: 'application/pdf' });
  const list = dlg.querySelector('[data-send]'), after = dlg.querySelector('[data-after]');
  dlg.querySelector('[data-file]').textContent = file; after.textContent = ''; list.replaceChildren();
  const touch = matchMedia('(pointer: coarse)').matches; let canShare = false;
  try { canShare = !!navigator.canShare?.({ files: [pdf] }); } catch { /* not supported */ }
  const attach = `Attach ${file} from your downloads, then press send.`;
  const add = (method, title, sub, tag, act) => {
    const el = document.createElement(typeof act === 'string' ? 'a' : 'button');
    if (typeof act === 'string') { el.href = act; el.dataset.track = ''; if (!act.startsWith('mailto')) { el.target = '_blank'; el.rel = 'noopener'; } } else el.type = 'button';
    el.className = 'qt-opt'; const b = document.createElement('b'), s = document.createElement('small'), i = document.createElement('i'); b.textContent = title; s.textContent = sub; i.textContent = tag; i.className = tag.startsWith('PDF') ? 'is-in' : '';
    el.append(b, i, s); list.append(el);
    el.addEventListener('click', async () => { track('quote_email_opened', { method }); after.textContent = typeof act === 'string' ? attach : (await act()) || ''; });
  };
  const draft = () => add('draft', 'Outlook desktop or Thunderbird', 'Downloads a ready draft. Open it, check it, press send.', 'PDF attached', async () => { save(await draftFile(to, subject, bodyText(data), blob, file), data.st.id + '.eml'); return `Open ${data.st.id}.eml from your downloads. If the PDF is missing, use another choice here.`; });
  const share = () => add('share', 'Share from this device', 'Pick your email app. The address is copied for you to paste into To.', 'PDF attached', async () => {
    try { await navigator.clipboard?.writeText(to); } catch { /* the address is in the text too */ }
    try { await navigator.share({ files: [pdf], title: subject, text: `To: ${to}\n\n${bodyText(data, true)}` }); return `Send it to ${to}.`; } catch (e) { return e.name === 'AbortError' ? '' : 'Sharing did not open. Use another choice here.'; }
  });
  if (touch && canShare) share();
  add('app', 'Default email app', 'Opens a message to ASTRO with your quote filled in.', 'Add the saved PDF', url.app);
  if (!touch) draft();
  add('gmail', 'Gmail', 'Opens in a new tab.', 'Add the saved PDF', url.gmail);
  add('outlook', 'Outlook on the web', 'Opens in a new tab.', 'Add the saved PDF', url.outlook);
  if (!dlg.dataset.on) { dlg.dataset.on = 1; dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); }
  dlg.showModal();
}
