const mammoth = require('mammoth'); const fs = require('fs');
mammoth.convertToHtml({ path: process.argv[2] }).then(r => {
  let body = r.value.replace(/<p>(<em>)?\(If the contents list.*?<\/p>/, '');
  const css = `@page{size:A4;margin:18mm 18mm 20mm 18mm}
  body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;line-height:1.45;color:#222}
  h1{color:#9B1B4E;font-size:18pt;margin:0 0 10px;page-break-before:always}
  h1:first-of-type{page-break-before:avoid}
  h2{font-size:13pt;color:#333;margin:18px 0 6px;page-break-after:avoid}
  h3{font-size:11pt;color:#9B1B4E;margin:12px 0 4px;page-break-after:avoid}
  table{border-collapse:collapse;width:100%;margin:6px 0 12px;font-size:9.5pt;page-break-inside:auto}
  tr{page-break-inside:avoid}
  td{border:1px solid #D9C3CC;padding:5px 7px;vertical-align:top}
  th{background:#9B1B4E;color:#fff;font-weight:bold;text-align:left;border:1px solid #9B1B4E;padding:5px 7px;vertical-align:top} th p{margin:0} td p{margin:0 0 3px} thead{display:table-header-group}
  table.box td{background:#FBE9F0;color:#222;font-weight:normal;border-top:3px solid #9B1B4E}
  p{margin:0 0 7px} li{margin-bottom:4px}
  .cover{text-align:center;padding-top:220px;page-break-after:always}
  .cover .t{font-size:40pt;font-weight:bold;color:#9B1B4E}
  .cover .s{font-size:18pt;font-weight:bold;margin:10px 0}
  .cover .m{color:#555;font-size:12pt}`;
  // first 5 paragraphs are the cover; wrap them
  const parts = body.split('</p>');
  const cover = parts.slice(0,5).join('</p>') + '</p>';
  const rest = parts.slice(5).join('</p>').replace(/^<p>Contents<\/p>/, '');
  const coverHtml = cover.replace(/<p>/g,'<div>').replace(/<\/p>/g,'</div>');
  const cv = coverHtml.split('</div>').filter(Boolean);
  const coverOut = `<div class="cover"><div class="t">${cv[0].replace('<div>','')}</div><div class="s">${cv[1].replace('<div>','')}</div><div class="m">${cv[2].replace('<div>','')}</div><br><br><div class="m">${cv[3].replace('<div>','')}</div><div class="m"><i>${cv[4].replace('<div>','')}</i></div></div>`;
  // mark single-cell tables as boxes
  const fixed = rest.replace(/<table>(\s*<tr>\s*<td>(?:(?!<\/td>).)*<\/td>\s*<\/tr>\s*)<\/table>/gs, '<table class="box">$1</table>');
  fs.writeFileSync(process.argv[3], `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Femora Module Details: Part A</title><style>${css}</style></head><body>${coverOut}${fixed}</body></html>`);
  console.log('html ok', r.messages.length, 'messages');
});
