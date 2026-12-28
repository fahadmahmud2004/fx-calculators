// npm run build: turns src/ into the two finished files, casio.js and casio.html.
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

// stylesheets become text with the fonts and pictures inside, so one file carries everything
const css = {
  name: 'css-text',
  setup(b) {
    b.onLoad({ filter: /\.css$/ }, async ({ path }) => {
      const r = await build({ entryPoints: [path], bundle: true, minify: true, write: false, loader: { '.woff2': 'dataurl', '.webp': 'dataurl' }, target: 'safari15.4' });
      return { contents: r.outputFiles[0].text, loader: 'text' };
    });
  },
};
const r = await build({ entryPoints: ['src/element.ts'], bundle: true, minify: true, write: false, format: 'iife', target: ['chrome87', 'safari15.4', 'firefox100'], plugins: [css], charset: 'utf8' });
// the credit and the licences travel with the file, wherever it is copied
const banner = `/*! fx-calculators ${JSON.parse(readFileSync('package.json', 'utf8')).version}
 * Copyright 2026 Fahad Mahmud, Freaking Waves (https://freakingwaves.com)
 * Apache License 2.0. Keep this notice. https://github.com/fahadmahmud2004/fx-calculators
 * Contains subset fonts under the SIL Open Font License 1.1 and qrcode-generator
 * (c) 2009 Kazuhiko Arase, MIT License. Full texts: THIRD_PARTY.md in the repository.
 * Not affiliated with or endorsed by CASIO COMPUTER CO., LTD. */
`;
const js = banner + r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('casio.js', js);
writeFileSync('casio.html', readFileSync('src/page.html', 'utf8').replace('/*CASIO*/', () => js));
console.log(`casio.js ${Math.round(js.length / 1024)} KB, ${Math.round(gzipSync(js).length / 1024)} KB when sent`);
// optional: a git-ignored file named .copy-to holds the path of a folder that gets a copy, such as your website's public folder
if (existsSync('.copy-to')) {
  const to = readFileSync('.copy-to', 'utf8').trim();
  mkdirSync(to, { recursive: true });
  for (const f of ['casio.js', 'casio.html']) copyFileSync(f, join(to, f));
}
