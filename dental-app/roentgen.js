// Röntgen-Testbilder: werden zur Laufzeit als SVG erzeugt.
// Das sind keine echten Aufnahmen, nur schematische Darstellungen für die Demo.

const ROENTGEN_BILDER = (() => {
  const url = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

  const rahmen = (w, h, inner, beschriftung) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs><radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#3d3d3d"/><stop offset="1" stop-color="#0a0a0a"/></radialGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#bg)"/>${inner}
    <text x="10" y="${h - 9}" fill="#9ca3af" font-family="sans-serif" font-size="12">${beschriftung}</text>
  </svg>`;

  // Ein Zahn: Krone (rechteckig, abgerundet) plus optional Wurzeln
  function zahn(x, y, o = {}) {
    const { w = 22, h = 26, wurzel = true, oben = true, rot = 0, fuellung = false, karies = false, wurzelfuellung = false, farbe = '#d4d4d4' } = o;
    const wl = 30; // Wurzellänge
    let s = `<g transform="rotate(${rot} ${x} ${y})">`;
    if (wurzel) {
      const wy = oben ? y - h / 2 - wl + 6 : y + h / 2 - 6;
      s += `<rect x="${x - w / 4}" y="${wy}" width="${w / 2}" height="${wl}" rx="${w / 5}" fill="#a3a3a3"/>`;
      if (wurzelfuellung) {
        const y1 = oben ? wy + 2 : wy + wl - 2;
        s += `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y}" stroke="#ffffff" stroke-width="2.5"/>`;
      }
    }
    s += `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w * 0.35}" fill="${farbe}"/>`;
    if (fuellung) s += `<rect x="${x - w * 0.3}" y="${y - h * 0.18}" width="${w * 0.6}" height="${h * 0.3}" rx="3" fill="#ffffff"/>`;
    if (karies) s += `<ellipse cx="${x + w * 0.42}" cy="${y + h * 0.05}" rx="${w * 0.14}" ry="${h * 0.15}" fill="#1f1f1f"/>`;
    s += '</g>';
    return s;
  }

  // Panorama (OPG): Oberkiefer und Unterkiefer, 14 Zähne je Kiefer
  const OBEN = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26];
  const UNTEN = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36];

  function opg() {
    let s = '<path d="M80 150 Q400 60 720 150" fill="none" stroke="#6b6b6b" stroke-width="8" opacity=".5"/>';
    s += '<path d="M100 285 Q400 355 700 285" fill="none" stroke="#6b6b6b" stroke-width="8" opacity=".5"/>';
    s += '<path d="M90 60 L90 330 M710 60 L710 330" stroke="#555" stroke-width="2" opacity=".4"/>';
    OBEN.forEach((nr, i) => {
      const d = i - 6.5;
      s += zahn(400 + d * 42, 150 + 0.7 * d * d, {
        oben: true,
        karies: nr === 26,
        wurzelfuellung: nr === 16,
      });
    });
    UNTEN.forEach((nr, i) => {
      const d = i - 6.5;
      s += zahn(400 + d * 42, 265 - 0.7 * d * d, {
        oben: false,
        fuellung: nr === 36,
        rot: nr === 48 ? 40 : 0,
        farbe: nr === 48 ? '#e5e5e5' : '#d4d4d4',
      });
    });
    // Retinierter Weisheitszahn 48 mit Markierung
    s += '<circle cx="' + (400 - 6.5 * 42) + '" cy="' + (265 - 0.7 * 6.5 * 6.5 + 30) + '" r="34" fill="none" stroke="#fde047" stroke-width="1.5" stroke-dasharray="4 4"/>';
    return url(rahmen(800, 400, s, 'Panorama-Röntgen · TESTBILD (schematisch)'));
  }

  // Bissflügel: Kronen von Ober- und Unterkiefer, je Bild ein Seitenbereich
  function bissfluegel(variante) {
    let s = '';
    const xs = [50, 100, 150];
    xs.forEach((x, i) => {
      const obenKaries = variante === 'karies' && i === 1;
      const unten = variante === 'fuellung' && i === 2;
      s += zahn(x, 60, { w: 40, h: 40, wurzel: false, oben: true, karies: obenKaries, fuellung: variante === 'fuellung' && i === 0 });
      s += zahn(x, 120, { w: 40, h: 40, wurzel: false, oben: false, fuellung: unten });
    });
    s += '<line x1="20" y1="90" x2="180" y2="90" stroke="#555" stroke-width="2"/>';
    return url(rahmen(200, 160, s, 'Bissflügel · TESTBILD'));
  }

  // Periapikal (Kontrolle nach Wurzelkanalbehandlung): Krone, zwei Wurzeln, Wurzelfüllung
  function periapikal() {
    let s = '';
    s += '<rect x="58" y="60" width="44" height="60" rx="16" fill="#ffffff"/>';
    s += '<path d="M60 115 Q58 200 70 240 L82 240 Q84 180 80 115 Z" fill="#a3a3a3"/>';
    s += '<path d="M100 115 Q102 200 92 240 L104 240 Q112 200 102 115 Z" fill="#a3a3a3"/>';
    s += '<line x1="72" y1="120" x2="72" y2="232" stroke="#ffffff" stroke-width="3"/>';
    s += '<line x1="96" y1="120" x2="96" y2="232" stroke="#ffffff" stroke-width="3"/>';
    s += '<line x1="80" y1="120" x2="80" y2="210" stroke="#ffffff" stroke-width="2"/>';
    return url(rahmen(160, 260, s, 'Periapikal 16 nach WKB · TESTBILD'));
  }

  return { opg, bissfluegel, periapikal };
})();
