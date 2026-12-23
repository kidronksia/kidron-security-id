// Page layouts and DOCX / PDF export. Sizes are in inches.
const CARD_W = 3.5, CARD_H = 4.5;
const PAPERS = {
  long:  { label: 'Long 8.5×13', w: 13,    h: 8.5,  cols: 3, pitch: 3.9 },
  short: { label: 'Short 8.5×11', w: 11,   h: 8.5,  cols: 2, pitch: 3.9 },
  a4:    { label: 'A4',                  w: 11.69, h: 8.27, cols: 3, pitch: 3.8 }
};

// Pages alternate fronts, backs. Backs are mirrored so double-sided printing lines up.
function layout(guards, paper) {
  const pages = [], { w, h, cols, pitch } = paper;
  const left = (w - (cols - 1) * pitch - CARD_W) / 2, top = (h - CARD_H) / 2;
  for (let i = 0; i < guards.length; i += cols) {
    const group = guards.slice(i, i + cols);
    for (const side of ['front', 'back'])
      pages.push(group.map((guard, n) => ({ guard, side, x: left + (side === 'front' ? n : cols - 1 - n) * pitch, y: top })));
  }
  return pages;
}

const jpeg = card => renderCard(card.guard, card.side, card.settings, 1200).toDataURL('image/jpeg', .9);
const pause = () => new Promise(r => setTimeout(r));

async function makePDF(guards, paper, settings) {
  const pdf = new jspdf.jsPDF({ unit: 'in', format: [paper.w, paper.h], orientation: 'landscape' });
  for (const [p, page] of layout(guards, paper).entries()) {
    if (p) pdf.addPage([paper.w, paper.h], 'landscape');
    for (const card of page) { pdf.addImage(jpeg({ ...card, settings }), 'JPEG', card.x, card.y, CARD_W, CARD_H); await pause(); }
  }
  return pdf.output('blob');
}

async function makeDOCX(guards, paper, settings) {
  const zip = new JSZip(), EMU = v => Math.round(v * 914400), TW = v => Math.round(v * 1440);
  const rels = [], body = [];
  let n = 0;
  for (const [p, page] of layout(guards, paper).entries()) {
    let runs = '';
    for (const card of page) {
      const id = ++n;
      zip.file(`word/media/card${id}.jpg`, jpeg({ ...card, settings }).split(',')[1], { base64: true });
      rels.push(`<Relationship Id="rId${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/card${id}.jpg"/>`);
      const cx = EMU(CARD_W), cy = EMU(CARD_H);
      runs += `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${id}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${EMU(card.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${EMU(card.y)}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:wrapNone/><wp:docPr id="${id}" name="ID ${id}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="card${id}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
      await pause();
    }
    body.push(`<w:p>${p ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}${runs}</w:p>`);
  }
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  zip.file('[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file('_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  zip.file('word/document.xml', `${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="${TW(paper.w)}" w:h="${TW(paper.h)}" w:orient="landscape"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
