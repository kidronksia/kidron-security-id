// Draws one side of the ID on a canvas. Units: 1200 x 1543 = 3.5in x 4.5in.
const C = { dark:'#1F5C3D', mid:'#2F7D52', light:'#A9DCB5', pale:'#F4FBF6', gold:'#D6AA2D', blue:'#8FD3F4' };
const ADDRESS = ['2nd Floor, Cortez Bldg., Ortega St., Brgy. IV,', 'San Fernando City, La Union 2500'];
const PHONES = 'Telefax: (072) 888-01-73  •  GM Direct Line: (072) 619-45-76';
const AGENCY = 'KIDRON SECURITY INVESTIGATION AGENCY OPC.';
const PT = 1200 / 252; // units per printed point

const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const ASSETS = {};
async function loadAssets() {
  await Promise.all(['40px Anton', '40px ArchivoBlack', '40px Arimo', 'bold 40px Arimo'].map(f => document.fonts.load(f, 'AÑñ')));
  [ASSETS.logo, ASSETS.qr, ASSETS.frame] = await Promise.all(['logo', 'qr', 'frame'].map(n => loadImage(`assets/${n}.png`)));
}

function rounded(x, x0, y0, w, h, r) { x.beginPath(); x.roundRect(x0, y0, w, h, r); }
function poly(x, pts, color) { x.fillStyle = color; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); }
function rect(x, a, b, w, h, color) { x.fillStyle = color; x.fillRect(a, b, w, h); }

// Single line, shrunk until it fits.
function line(x, text, cx, y, size, { font = 'Arimo', weight = '', color = C.dark, width = 1100, align = 'center', outline = 0 } = {}) {
  const set = s => x.font = `${weight} ${s}px ${font}`;
  set(size);
  while (size > 8 && x.measureText(text).width > width) set(--size);
  x.textAlign = align; x.textBaseline = 'middle';
  if (outline) { x.strokeStyle = C.blue; x.lineWidth = outline * 2; x.lineJoin = 'round'; x.strokeText(text, cx, y); }
  x.fillStyle = color; x.fillText(text, cx, y);
}
// Wrapped, centred paragraph. Returns the y after the last line.
function paragraph(x, text, y, pt, opts = {}) {
  const size = pt * PT; x.font = `${opts.weight || ''} ${size}px Arimo`;
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (x.measureText(next).width > 1100 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  }
  for (const l of lines) { line(x, l, 600, y + size * .58, size, opts); y += size * 1.15; }
  return y;
}

function background(x, front) {
  x.save(); x.scale(.5, .5);
  const head = front ? 650 : 370;
  rect(x, 0, 0, 2400, 3086, C.pale); rect(x, 0, 0, 2400, head, C.light);
  for (const flip of [false, true]) {
    const X = v => flip ? 2400 - v : v;
    poly(x, [[X(0),250],[X(250),0],[X(360),0],[X(0),360]], '#C6E8D0');
    poly(x, [[X(0),430],[X(430),0],[X(480),0],[X(0),480]], '#93CDA5');
    poly(x, [[X(0),head],[X(0),head-150],[X(150),head]], '#93CDA5');
  }
  rect(x, 0, head, 2400, 14, C.mid); rect(x, 0, head + 22, 2400, 8, C.gold);
  if (front) {
    for (const flip of [false, true]) {
      const X = v => flip ? 2400 - v : v;
      poly(x, [[X(0),2410],[X(380),2850],[X(250),2850],[X(0),2560]], C.light);
      poly(x, [[X(0),2640],[X(180),2850],[X(0),2850]], C.mid);
      rect(x, Math.min(X(170), X(520)), 2213, 350, 8, C.gold);
      poly(x, [[X(550),2199],[X(550)+18,2217],[X(550),2235],[X(550)-18,2217]], C.gold);
    }
  } else {
    x.globalAlpha = .07; x.drawImage(ASSETS.logo, 625, 930, 1150, 1150); x.globalAlpha = 1;
    [1336, 1428, 1520].forEach(y => rect(x, 920, y - 2, 1340, 4, C.light));
  }
  const foot = front ? 2850 : 2640;
  rect(x, 0, foot, 2400, 3086 - foot, C.light); rect(x, 0, foot, 2400, 14, C.gold);
  x.restore();
}

function codes(x, px, py, barcode) {
  rounded(x, px, py, 720, 180, 20); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = C.light; x.lineWidth = 3; x.stroke();
  x.imageSmoothingEnabled = false;
  if (barcode) x.drawImage(barcode, px + 15, py + 15, 500, 150);
  x.drawImage(ASSETS.qr, px + 535, py + 5, 170, 170);
  x.imageSmoothingEnabled = true;
}
function makeBarcode(value) {
  const c = document.createElement('canvas');
  try { JsBarcode(c, value || 'KSIA-0000', { format: 'CODE128', displayValue: false, margin: 0, width: 4, height: 150, lineColor: C.dark }); return c; }
  catch { return null; } // characters a barcode cannot hold
}

function drawFront(x, g, s, preview) {
  background(x, true);
  const title = (t, y, size, font) => line(x, t, 600, y, size, { font, width: 1100, outline: Math.max(2, size / 45) });
  title('KIDRON SECURITY', 128, 165, 'Anton');
  title('INVESTIGATION AGENCY OPC.', 255, 65, 'ArchivoBlack');
  x.drawImage(ASSETS.frame, 60, 385, 500, 556);
  if (g.photo) { // fill the frame, keeping the top of the head
    const i = g.photo, s = Math.max(454 / i.width, 510 / i.height), w = 454 / s, h = 510 / s;
    x.drawImage(i, (i.width - w) / 2, (i.height - h) * .2, w, h, 83, 408, 454, 510);
  } else {
    rect(x, 83, 408, 454, 510, '#E9EEEB');
    line(x, 'PHOTO', 310, preview ? 630 : 663, 60, { font: 'ArchivoBlack', color: '#8AA093' });
    if (preview) line(x, 'PNG or JPG', 310, 710, 48, { weight: 'bold', color: '#55705F' });
  }
  x.drawImage(ASSETS.logo, 590, 383, 560, 560);
  line(x, g.name || 'FULL NAME', 600, 1008, 84, { font: 'ArchivoBlack', color: C.mid, width: 1090 });
  line(x, g.position || 'SECURITY GUARD', 600, 1092, 50, { font: 'ArchivoBlack', width: 600 });
  line(x, `ID NO.: ${g.id}`, 600, 1150, 37, { weight: 'bold' });
  line(x, `VALID THRU: ${g.valid}`, 600, 1194, 37, { weight: 'bold' });
  codes(x, 240, 1235, makeBarcode(g.id));
  line(x, 'WE SERVE TO PROTECT', 600, 1483, 55, { font: 'ArchivoBlack' });
}

function drawBack(x, g, s, preview) {
  background(x, false);
  line(x, 'TERMS & CONDITIONS', 600, 99, 95, { font: 'Anton', width: 1000, outline: 2 });
  let y = paragraph(x, 'This card is being issued to the person who appears on the reverse side of this card.', 200, 8, { color: '#26352B' });
  paragraph(x, 'This card is non-transferable.', y, 8, { color: '#26352B' });
  paragraph(x, `LOSS OF THIS ID CARD MUST BE REPORTED IMMEDIATELY TO ${AGENCY}`, 340, 8, { weight: 'bold' });
  paragraph(x, `LOSS OR NON-RENEWAL OF THIS ID CARD WILL BE CHARGED PHP ${s.fee}.`, 480, 8, { weight: 'bold', color: '#C8102E' });
  line(x, 'IN CASE OF EMERGENCY', 60, 598, 10 * PT, { font: 'ArchivoBlack', align: 'left' });
  [['CONTACT PERSON:', g.contact], ['CONTACT NUMBER:', g.phone], ['ADDRESS:', g.address]].forEach(([label, value], i) => {
    const row = 646 + i * 46;
    line(x, label, 60, row, 8 * PT, { weight: 'bold', color: '#55705F', align: 'left', width: 420 });
    line(x, value, 500, row, 9 * PT, { weight: 'bold', align: 'left', width: 640 });
  });
  const signer = (cx, y, name, role, img, maxW, maxH, width) => {
    line(x, name, cx, y + 26, 10.5 * PT, { weight: 'bold', width });
    line(x, role, cx, y + 73, 7.5 * PT, { weight: 'bold', color: C.mid, width });
    if (img) { const k = Math.min(maxW / img.width, maxH / img.height); x.drawImage(img, cx - img.width * k / 2, y - 14 - img.height * k / 2, img.width * k, img.height * k); }
  };
  signer(600, 862, g.name || 'FULL NAME', 'SIGNATURE OVER PRINTED NAME', g.signature, 420, 170, 800);
  if (preview && !g.signature) {
    x.setLineDash([14, 10]); rounded(x, 330, 775, 540, 76, 14); x.strokeStyle = '#8AA093'; x.lineWidth = 3; x.stroke(); x.setLineDash([]);
    line(x, 'SIGNATURE: PNG or JPG', 600, 813, 36, { weight: 'bold', color: '#55705F', width: 500 });
  }
  signer(312, 1014, s.hrName, 'HR OFFICER', null, 0, 0, 560);
  // Trinity's signature is centred, only touching the top of her name so it stays readable.
  if (s.hrSig) { const k = Math.min(140 / s.hrSig.width, 100 / s.hrSig.height), w = s.hrSig.width * k, h = s.hrSig.height * k; x.drawImage(s.hrSig, 312 - w / 2, 1034 - h, w, h); }
  signer(888, 1014, s.gmName, 'GENERAL MANAGER', s.gmSig, 300, 145, 560);
  x.drawImage(ASSETS.logo, 90, 1100, 200, 200);
  codes(x, 340, 1110, makeBarcode(g.id));
  line(x, AGENCY, 600, 1360, 7.6 * PT, { font: 'ArchivoBlack' });
  ADDRESS.forEach((t, i) => line(x, t, 600, 1410 + i * 40, 8 * PT, { weight: 'bold' }));
  line(x, PHONES, 600, 1503, 7 * PT, { weight: 'bold' });
}

function renderCard(guard, side, settings, width = 1500, preview = false) {
  const c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * 1543 / 1200);
  const x = c.getContext('2d');
  rect(x, 0, 0, c.width, c.height, '#fff');
  x.scale(width / 1200, width / 1200);
  x.save(); rounded(x, 0, 0, 1200, 1543, 45); x.clip();
  (side === 'front' ? drawFront : drawBack)(x, guard, settings, preview);
  x.restore();
  rounded(x, 2, 2, 1196, 1539, 45); x.strokeStyle = C.light; x.lineWidth = 4; x.stroke();
  return c;
}
