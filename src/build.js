// بناء الموقع: يقرأ data/ وفهرس الصور، ويُخرج HTML ثابتًا في dist/.
// بلا مكتبات خارجية عمدًا: لا تثبيت، ولا شيء ينكسر على اتصال ضعيف.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderHome } from './templates/home.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const readJSON = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---- البيانات ----
const data = {
  site: readJSON('data/site.json'),
  markaz: readJSON('data/markaz.json'),
  furuu: readJSON('data/furuu.json'),
  anshita: readJSON('data/anshita.json'),
  hafalat: readJSON('data/hafalat.json'),
  injazat: readJSON('data/injazat.json'),
  home: readJSON('data/home.json'),
};

// ---- الصور: فهرس + ملفات الروابط، مفهرسة بالمعرّف ----
const catalog = readJSON('assets/images/catalog.json').images;
const images = new Map();
for (const folder of ['halaqat', 'ihtifalat', 'musaadat']) {
  const file = `assets/images/${folder}/${folder}.links.json`;
  if (!existsSync(join(root, file))) continue;
  for (const img of readJSON(file).images) images.set(img.id, { ...img, folder });
}
for (const entry of catalog) {
  if (images.has(entry.drive_id)) Object.assign(images.get(entry.drive_id), entry);
}

/** يعيد بيانات صورة جاهزة للنشر، أو يوقف البناء إن لم تكن مفهرسة أو مأذونة أو بلا نصّ بديل. */
data.image = (id) => {
  const img = images.get(id);
  if (!img) throw new Error(`صورة غير موجودة في ملفات الروابط: ${id}`);
  if (img.consent !== 'عام') throw new Error(`صورة غير مأذونة للنشر: ${img.file}`);
  if (!img.alt) throw new Error(`صورة بلا نصّ بديل (alt) في catalog.json: ${img.file}`);
  return img;
};

// ---- الإخراج ----
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const css = readFileSync(join(root, 'src/patterns.css'), 'utf8') + readFileSync(join(root, 'src/styles.css'), 'utf8');
const js = readFileSync(join(root, 'src/main.js'), 'utf8');

// أيقونات Lucide (ISC) من src/icons: نأخذ محتوى الرسم فقط، والقالب يضع الإطار الموحّد.
const icons = Object.fromEntries(
  readdirSync(join(root, 'src/icons'))
    .filter((f) => f.endsWith('.svg'))
    .map((f) => [
      f.replace(/\.svg$/, ''),
      readFileSync(join(root, 'src/icons', f), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').trim(),
    ]),
);
// نجمة الشعار من ملفاتها في assets/motifs (مصدر واحد للشكل)
const paths = (f) => readFileSync(join(root, 'assets/motifs', f), 'utf8').match(/<path[^>]*\/>/g).join('');
const motifs = { star: paths('star.svg'), mark: paths('star-mark.svg') };
writeFileSync(join(out, 'index.html'), renderHome(data, { css, js, motifs, icons }));

// الأصول التي تحتاجها الصفحات فقط (لا الأصل الثقيل logo.png)
cpSync(join(root, 'src/assets/fonts'), join(out, 'assets/fonts'), { recursive: true });
mkdirSync(join(out, 'assets/logo'), { recursive: true });
for (const f of ['logo-96.webp', 'logo-192.webp', 'logo-384.webp', 'logo-512.png', 'favicon-32.png', 'apple-touch-icon.png']) {
  cpSync(join(root, 'assets/logo', f), join(out, 'assets/logo', f));
}
for (const dir of ['assets/video', 'assets/og']) {
  if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true });
}
if (existsSync(join(root, 'assets/audio'))) {
  cpSync(join(root, 'assets/audio'), join(out, 'assets/audio'), { recursive: true });
}

const { url } = data.site;
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${url ? `Sitemap: ${url}sitemap.xml\n` : ''}`);
if (url) {
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(
    join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
  );
}
writeFileSync(join(out, '.nojekyll'), '');
// صفحة 404 عربية (GitHub Pages يعرضها لأي رابط غير موجود)
const base = url ? new URL(url).pathname : '/';
writeFileSync(join(out, '404.html'), readFileSync(join(root, 'src/404.html'), 'utf8').replaceAll('{{BASE}}', base));

console.log('تمّ البناء في dist/');
