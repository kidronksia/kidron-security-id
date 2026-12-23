// Screen logic. Nothing is saved anywhere: guard data lives only in this browser tab.
const MAX = 20;
const $ = id => document.getElementById(id);
const blank = () => ({ name: '', position: 'SECURITY GUARD', id: '', valid: '', contact: '', phone: '', address: '', photo: null, signature: null });
let guards = [], current = 0, dirty = false, signatures = {};

const say = (text, bad = false) => { $('message').textContent = text; $('message').className = bad ? 'error' : ''; };
const settings = () => ({ fee: $('fee').value.trim(), hrName: $('hrName').value.trim().toUpperCase(), gmName: $('gmName').value.trim().toUpperCase(), ...signatures });
// Card text is printed in capitals, with defaults filled in.
const printable = g => ({ ...g, name: g.name.trim().toUpperCase(), position: (g.position.trim() || 'SECURITY GUARD').toUpperCase(), id: g.id.trim(),
  valid: (g.valid.trim() || defaultValid()).toUpperCase(), contact: g.contact.trim().toUpperCase() });

/* ---- Dates: picked on a calendar, printed as DECEMBER 31, 2027 ---- */
const dateWords = iso => iso ? new Date(iso + 'T00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase() : '';
const dateValue = text => { const d = new Date(text); return !text || isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const defaultValid = () => dateWords($('valid').value);

function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---- PIN ---- */
let checking = false, locked = false;
function drawDots() {
  document.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('on', i < $('pin').value.length));
}
function showTries(left) {
  locked = left === 0;
  $('tries').textContent = locked ? '' : `${left} of 5 tries left today`;
  if (locked) $('pinError').textContent = 'Locked: 5 wrong tries. Please try again tomorrow.';
  $('pin').disabled = locked;
  document.querySelectorAll('#keypad button').forEach(b => b.disabled = locked);
}
function typed() {
  $('pin').value = $('pin').value.replace(/\D/g, '').slice(0, 6);
  if ($('pin').value) $('pinError').textContent = '';
  drawDots();
  if ($('pin').value.length === 6) $('pinForm').requestSubmit();
}
$('pin').oninput = typed;
// One handler for both the on-screen keypad and the keyboard.
function press(key) {
  if (checking || locked) return;
  const pin = $('pin').value;
  $('pin').value = key === 'clear' ? '' : key === 'back' ? pin.slice(0, -1) : pin + key;
  typed();
}
for (const key of document.querySelectorAll('#keypad button')) key.onclick = () => press(key.dataset.key || key.textContent);
document.addEventListener('keydown', e => {
  if ($('lock').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = /^\d$/.test(e.key) ? e.key : { Backspace: 'back', Delete: 'clear', Escape: 'clear' }[e.key];
  if (!key) return;
  e.preventDefault();
  press(key);
});
fetch('/api/unlock').then(r => r.json()).then(d => showTries(d.left)).catch(() => {});

$('pinForm').onsubmit = async e => {
  e.preventDefault();
  if (checking || locked || $('pin').value.length < 6) return;
  checking = true; $('pinError').textContent = ''; $('tries').textContent = 'Checking…';
  try {
    const res = await fetch('/api/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: $('pin').value }) });
    const data = await res.json();
    if (!res.ok) {
      showTries(data.left);
      if (data.left) $('pinError').textContent = 'Wrong PIN. Please try again.';
      $('pinForm').classList.remove('shake'); void $('pinForm').offsetWidth; $('pinForm').classList.add('shake');
    } else {
      await loadAssets();
      signatures = { hrSig: await loadImage(data.signatures.hr), gmSig: await loadImage(data.signatures.gm) };
      $('lock').hidden = true; $('app').hidden = false; $('tries').textContent = '';
      if (!guards.length) guards.push(blank()); // the example slot
      show();
    }
  } catch { $('pinError').textContent = 'Could not check the PIN. Check your connection.'; $('tries').textContent = ''; }
  $('pin').value = ''; drawDots(); checking = false;
  if (!$('lock').hidden && !locked) $('pin').focus();
};
$('lockBtn').onclick = () => location.reload();
window.addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

/* ---- List, form, preview ---- */
function drawList() {
  $('list').replaceChildren(...guards.map((g, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), label = document.createElement('span'), note = document.createElement('small');
    b.type = 'button'; b.setAttribute('aria-current', i === current);
    label.textContent = `${i + 1}. ${g.name || (i ? 'New guard' : 'Example: type the guard here')}`;
    note.textContent = [!g.name.trim() && 'no name', !g.id.trim() && 'no ID', !g.photo && 'no photo', !printable(g).signature && 'no signature'].filter(Boolean).join(', ');
    b.append(label, note); b.onclick = () => { current = i; show(); }; li.append(b); return li;
  }));
  $('count').textContent = `${guards.length} of ${MAX} guards`;
  $('addBtn').disabled = guards.length >= MAX;
}
function drawForm() {
  const g = guards[current];
  $('form').hidden = !g; if (!g) return;
  $('form').replaceChildren(...COLUMNS.map(c => {
    const label = document.createElement('label'), input = document.createElement('input');
    label.textContent = c.header + (c.required ? ' *' : '');
    if (['name', 'address'].includes(c.key)) label.className = 'wide';
    input.value = g[c.key]; input.maxLength = c.key === 'address' ? 60 : 40;
    input.placeholder = 'e.g. ' + c.example;
    input.oninput = () => { g[c.key] = input.value; dirty = true; drawList(); drawPreview(); };
    label.append(input);
    if (c.key === 'valid') {
      const words = document.createElement('small');
      input.type = 'date'; input.removeAttribute('maxlength'); input.value = dateValue(g.valid || defaultValid());
      words.textContent = 'Prints as: ' + (g.valid || defaultValid()).toUpperCase();
      input.oninput = () => { g.valid = dateWords(input.value); words.textContent = 'Prints as: ' + (g.valid || defaultValid()); dirty = true; drawPreview(); };
      label.append(words);
    }
    return label;
  }));
  const uploads = document.createElement('div'); uploads.className = 'uploads wide';
  for (const [kind, title, input] of [['photo', 'Photo', 'onePhoto'], ['signature', 'Signature', 'oneSignature']]) {
    const box = document.createElement('button'), text = document.createElement('span');
    box.type = 'button'; box.className = 'upload';
    text.textContent = g[kind] ? `Change ${title.toLowerCase()}` : `Upload ${title.toLowerCase()} (PNG or JPG)`;
    if (g[kind]) { // small picture of what was uploaded
      const thumb = document.createElement('canvas'), k = Math.min(160 / g[kind].width, 90 / g[kind].height);
      thumb.width = g[kind].width * k; thumb.height = g[kind].height * k;
      thumb.getContext('2d').drawImage(g[kind], 0, 0, thumb.width, thumb.height); box.append(thumb);
    }
    box.append(text); box.onclick = () => $(input).click(); uploads.append(box);
  }
  $('form').append(uploads);
  if (current > 0) {
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove guard'; remove.className = 'danger wide';
    remove.onclick = () => {
      if (g.name && !confirm(`Remove ${g.name}?`)) return;
      guards.splice(current, 1); current--; dirty = true; show();
    };
    $('form').append(remove);
  }
}
let timer;
function drawPreview() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const g = printable(guards[current] || blank());
    $('preview').replaceChildren(...['front', 'back'].map(side => {
      const c = renderCard({ ...g, id: g.id || 'KSIA-0000' }, side, settings(), 600, true); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${side} of the ID`); return c;
    }));
  }, 80);
}
const show = () => { drawList(); drawForm(); drawPreview(); };
for (const id of ['hrName', 'gmName', 'fee']) $(id).oninput = drawPreview;
$('valid').onchange = show;

$('addBtn').onclick = () => { if (guards.length < MAX) { guards.push(blank()); current = guards.length - 1; show(); $('form').scrollIntoView({ block: 'start' }); $('form').querySelector('input').focus({ preventScroll: true }); } };

/* ---- Photos ---- */
const readPhoto = file => loadImage(URL.createObjectURL(file));
$('onePhoto').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const g = guards[current];
  try { g.photo = await readPhoto(file); dirty = true; show(); say(''); }
  catch { say('That picture could not be opened. Please use a JPG or PNG file.', true); }
};
// Keeps only the ink of a signature written on white paper, trimmed to its edges.
async function readSignature(file) {
  const img = await readPhoto(file), k = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
  const data = x.getImageData(0, 0, c.width, c.height), p = data.data;
  let left = c.width, top = c.height, right = 0, bottom = 0;
  for (let i = 0; i < p.length; i += 4) {
    const light = (p[i] + p[i + 1] + p[i + 2]) / 3, ink = p[i + 3] * Math.max(0, Math.min(1, (170 - light) / 80));
    p[i] = p[i + 1] = p[i + 2] = 10; p[i + 3] = ink;
    if (ink > 60) { const X = i / 4 % c.width, Y = Math.floor(i / 4 / c.width); left = Math.min(left, X); right = Math.max(right, X); top = Math.min(top, Y); bottom = Math.max(bottom, Y); }
  }
  if (right <= left || bottom <= top) throw new Error('empty');
  x.putImageData(data, 0, 0);
  const out = document.createElement('canvas'); out.width = right - left + 1; out.height = bottom - top + 1;
  out.getContext('2d').drawImage(c, -left, -top);
  return out;
}
$('oneSignature').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { guards[current].signature = await readSignature(file); dirty = true; show(); say(''); }
  catch { say('No signature found. Use a clear picture of dark ink on white paper.', true); }
};
/* ---- Excel ---- */
for (const c of COLUMNS) {
  const tr = $('guide').insertRow();
  for (const text of [c.header, c.required ? 'Yes' : 'No', `${c.help}. Example: ${c.example}`]) tr.insertCell().textContent = text;
}
$('importBtn').onclick = () => $('importDialog').showModal();
$('cancelBtn').onclick = () => $('importDialog').close();
$('chooseBtn').onclick = () => $('excelFile').click();
$('templateBtn').onclick = async () => download(await makeExcel([]), 'Kidron_ID_Template.xlsx');
$('excelFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  $('importDialog').close();
  try {
    const rows = await readExcel(file);
    const old = guards;
    guards = rows.slice(0, MAX).map(r => {
      const g = { ...blank(), ...r, position: r.position || 'SECURITY GUARD' };
      const before = old.find(o => o.id && o.id === g.id); // keep pictures already added
      g.photo = before?.photo || null; g.signature = before?.signature || null;
      return g;
    });
    current = 0; dirty = true; show();
    say(`${guards.length} guard(s) imported.` + (rows.length > MAX ? `\nOnly the first ${MAX} of ${rows.length} rows were used.` : ''), rows.length > MAX);
  } catch (err) { say(err.message, true); }
};
$('exportBtn').onclick = async () => {
  const filled = guards.filter(g => g.name.trim() || g.id.trim());
  if (!filled.length) return say('Add at least one guard before exporting.', true);
  download(await makeExcel(filled), 'Kidron_Security_Guards.xlsx'); dirty = false;
  say(`${filled.length} guard(s) exported. Photos and signatures are not stored in Excel.`);
};

/* ---- DOC / PDF ---- */
for (const [value, p] of Object.entries(PAPERS)) $('paper').add(new Option(`${p.label} · ${p.cols} IDs`, value));
$('downloadBtn').onclick = async () => {
  if (!guards.length) return say('Add at least one guard first.', true);
  const bad = guards.findIndex(g => !g.name.trim() || !g.id.trim());
  if (bad >= 0) { current = bad; show(); return say(`Guard ${bad + 1} needs a Full Name and an ID Number.`, true); }
  const ids = guards.map(g => g.id.trim().toLowerCase()), dup = ids.findIndex((v, i) => ids.indexOf(v) !== i);
  if (dup >= 0) { current = dup; show(); return say(`ID Number ${guards[dup].id} is used twice.`, true); }
  const noPhoto = guards.filter(g => !g.photo).length;
  if (noPhoto && !confirm(`${noPhoto} guard(s) have no photo. Continue with a blank photo box?`)) return;
  const format = $('format').value, paper = PAPERS[$('paper').value], button = $('downloadBtn');
  button.disabled = true; say('Creating your file, please wait…');
  try {
    const blob = await (format === 'pdf' ? makePDF : makeDOCX)(guards.map(printable), paper, settings());
    download(blob, `Kidron_IDs_${$('paper').value}.${format}`);
    say(`Done. ${guards.length} ID(s) saved.`);
  } catch (err) { console.error(err); say('The file could not be created. ' + err.message, true); }
  button.disabled = false;
};
