// Génère toutes les icônes de l'application à partir du logo.
// Usage : node tools/icones.js chemin/vers/logo.(png|jpg|svg) [couleurFond]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const src = process.argv[2] || path.join(__dirname, '../assets/logo-provisoire.svg');
  const bg = process.argv[3] || '#6b0f2a';
  const ext = path.extname(src).slice(1).toLowerCase();
  const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
  const data = 'data:' + mime + ';base64,' + fs.readFileSync(src).toString('base64');
  const out = path.join(__dirname, '../www/icons'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  async function shot(file, size, pad, round, fond) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<body style="margin:0;background:${fond || 'transparent'};width:${size}px;height:${size}px;display:grid;place-items:center;${round ? 'border-radius:' + round + 'px;overflow:hidden' : ''}"><img src="${data}" style="width:${size - 2 * pad}px;height:${size - 2 * pad}px;object-fit:contain"></body>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: file, omitBackground: !fond });
  }
  await shot(path.join(out, 'logo.png'), 256, 0, 0, null);
  await shot(path.join(out, 'icon-192.png'), 192, 8, 0, bg);
  await shot(path.join(out, 'icon-512.png'), 512, 20, 0, bg);
  await shot(path.join(out, 'icon-maskable-512.png'), 512, 96, 0, bg);
  await shot(path.join(out, 'apple-touch-icon.png'), 180, 12, 0, bg);
  // Sources pour l'application Android (@capacitor/assets)
  const a = path.join(__dirname, '../assets');
  await shot(path.join(a, 'icon-only.png'), 1024, 140, 0, bg);
  await shot(path.join(a, 'icon-foreground.png'), 1024, 250, 0, null);
  await p.setViewportSize({ width: 1024, height: 1024 }); await p.setContent(`<body style="margin:0;background:${bg}"></body>`); await p.screenshot({ path: path.join(a, 'icon-background.png') });
  await shot(path.join(a, 'splash.png'), 2732, 1000, 0, bg);
  await shot(path.join(a, 'splash-dark.png'), 2732, 1000, 0, bg);
  await b.close(); console.log('Icônes générées dans www/icons et assets/');
})();
