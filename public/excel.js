// Excel import / export. One row per guard.
const COLUMNS = [
  { key: 'name',     header: 'Full Name',       width: 32, required: true,  help: 'First name, middle initial, last name', example: 'JUAN A. DELA CRUZ' },
  { key: 'position', header: 'Position',        width: 22, required: false, help: 'Blank means SECURITY GUARD', example: 'SECURITY GUARD' },
  { key: 'id',       header: 'ID Number',       width: 16, required: true,  help: 'Unique for each guard; also becomes the barcode', example: 'KSIA-0001' },
  { key: 'valid',    header: 'Valid Until',     width: 22, required: false, help: 'Blank uses the date in Settings', example: 'DECEMBER 31, 2027' },
  { key: 'contact',  header: 'Contact Person',  width: 30, required: false, help: 'Who to call in an emergency', example: 'MARIA DELA CRUZ' },
  { key: 'phone',    header: 'Contact Number',  width: 20, required: false, help: 'Emergency phone number', example: '09171234567' },
  { key: 'address',  header: 'Address',         width: 44, required: false, help: 'Emergency contact address (short)', example: 'San Fernando City, La Union' }
];

function styleHeader(row) {
  row.eachCell(c => { c.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5C3D' } }; });
  row.height = 24;
}

async function makeExcel(guards) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Guards', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = COLUMNS.map(c => ({ header: c.header, key: c.key, width: c.width, style: { numFmt: '@', font: { size: 13 } } }));
  styleHeader(sheet.getRow(1));
  guards.forEach(g => sheet.addRow(Object.fromEntries(COLUMNS.map(c => [c.key, g[c.key] || '']))));
  const guide = book.addWorksheet('Guidelines');
  guide.columns = [{ header: 'Column', width: 22 }, { header: 'Required?', width: 14 }, { header: 'What to type', width: 52 }, { header: 'Example', width: 34 }];
  styleHeader(guide.getRow(1));
  COLUMNS.forEach(c => guide.addRow([c.header, c.required ? 'Yes' : 'No', c.help, c.example]));
  guide.addRow([]);
  guide.addRow(['Type guards in the "Guards" sheet, one per row, up to 20. Do not rename the column headings.']);
  return new Blob([await book.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function cellText(cell) {
  let v = cell.value;
  if (v && typeof v === 'object' && 'result' in v) v = v.result; // formula
  if (v instanceof Date) return v.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
  if (v == null) return '';
  if (typeof v === 'object') return (v.richText ? v.richText.map(t => t.text).join('') : String(v.text || '')).trim();
  return String(v).trim();
}

async function readExcel(file) {
  const book = new ExcelJS.Workbook();
  try { await book.xlsx.load(await file.arrayBuffer()); }
  catch { throw new Error('That file could not be read. Please use an .xlsx Excel file.'); }
  const sheet = book.getWorksheet('Guards') || book.worksheets[0];
  const at = {};
  sheet?.getRow(1).eachCell((cell, n) => {
    const found = COLUMNS.find(c => c.header.toLowerCase() === cellText(cell).toLowerCase());
    if (found) at[found.key] = n;
  });
  const missing = COLUMNS.filter(c => c.required && !at[c.key]).map(c => c.header);
  if (missing.length) throw new Error(`Missing column: ${missing.join(', ')}. Download the template and use its headings.`);
  const rows = [];
  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const g = Object.fromEntries(COLUMNS.map(c => [c.key, at[c.key] ? cellText(row.getCell(at[c.key])) : '']));
    if (/^\d{5}$/.test(g.valid)) g.valid = cellText({ value: new Date(Math.round((g.valid - 25569) * 864e5)) }); // date stored as a number
    if (/^9\d{9}$/.test(g.phone)) g.phone = '0' + g.phone; // Excel drops the leading zero
    if (Object.values(g).some(Boolean)) rows.push(g);
  });
  if (!rows.length) throw new Error('No guards found. Type them in the "Guards" sheet starting on row 2.');
  return rows;
}
