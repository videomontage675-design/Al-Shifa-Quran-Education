// قالب الصفحة الرئيسية. كل نصّ وكل رقم يأتي من data/؛ لا شيء مكتوب هنا يدويًّا سوى البنية.

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** يستبدل {key} بقيمته من vars بعد الهروب. */
const fill = (text, vars) => esc(text).replace(/\{(\w+)\}/g, (_, k) => {
  if (!(k in vars)) throw new Error(`متغيّر غير معرّف في النص: {${k}}`);
  return esc(vars[k]);
});

/** يسرد الأسماء بالعربية: «أ، وب، وج». */
const listAr = (names) => names.map((n, i) => (i === 0 ? n : `و${n}`)).join('، ');

// ---- الصور عبر weserv (انظر DESIGN.md §8) ----
const WIDTHS = [400, 800, 1200, 1600];
const imgUrl = (id, w, [rw, rh]) =>
  `https://images.weserv.nl/?url=https://lh3.googleusercontent.com/d/${id}%3Dw2000` +
  `&w=${w}&h=${Math.round((w * rh) / rw)}&fit=cover&a=attention&q=62&output=webp&we`;

function picture(img, ratio, sizes, { eager = false } = {}) {
  const srcset = WIDTHS.map((w) => `${esc(imgUrl(img.id, w, ratio))} ${w}w`).join(', ');
  const [rw, rh] = ratio;
  return `<img src="${esc(imgUrl(img.id, 800, ratio))}" srcset="${srcset}" sizes="${sizes}"
      width="${rw * 200}" height="${rh * 200}" alt="${esc(img.alt)}"
      ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function figure(data, { id, ratio, caption }, sizes) {
  const img = data.image(id);
  const tall = ratio[1] > ratio[0] ? ' photo--tall' : '';
  return `<figure class="photo${tall}" style="--ratio:${ratio[0]}/${ratio[1]}">
    ${picture(img, ratio, sizes)}
    ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
  </figure>`;
}

const marker = (label) =>
  `<p class="marker" aria-hidden="true"><svg class="marker__star"><use href="#star-mark"/></svg><span>${esc(label)}</span></p>`;

// ---- القالب ----
export function renderHome(data, { css, js, motifs }) {
  const { site, markaz, furuu, anshita, hafalat, home } = data;
  const s = markaz.stats;
  const latest = [...hafalat].sort((a, b) => b.year - a.year)[0];
  const vars = {
    halaqat: s.halaqat,
    students: s.students,
    teachers: s.teachers,
    khatimun: s.khatimunCumulative,
    year: latest.year,
    batchCount: latest.graduatesCount,
  };

  // السلسلة: الإجمالي من markaz.json، والدفعة الأحدث ذهبية في آخرها.
  const total = s.khatimunCumulative;
  const fresh = latest.graduatesCount;
  const stars = Array.from({ length: total }, (_, i) => {
    const isNew = i >= total - fresh;
    return `<li class="chain__star${isNew ? ' is-new' : ''}"${isNew ? ` style="--i:${i - (total - fresh)}"` : ''}><svg><use href="#star-mark"/></svg></li>`;
  }).join('');

  const ogImage = imgUrl(site.ogImage, 1200, [1200, 630]).replace('&a=attention', '');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: markaz.name,
    alternateName: [markaz.shortName, `${markaz.shortName} جبل حبشي`],
    url: site.url,
    logo: `${site.url}assets/logo/logo-384.webp`,
    image: ogImage,
    description: home.description,
    foundingDate: String(markaz.startYear),
    founder: { '@type': 'Person', name: markaz.founder.name },
    address: {
      '@type': 'PostalAddress',
      addressLocality: `${markaz.location.uzla}، ${markaz.location.district}`,
      addressRegion: markaz.location.governorate,
      addressCountry: 'YE',
    },
    areaServed: `${markaz.location.district}، ${markaz.location.governorate}`,
    sameAs: [markaz.links.youtube],
  };

  const v = home.voice;
  const ytThumb = `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;

  return `<!doctype html>
<html lang="${site.lang}" dir="${site.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(home.title)}</title>
<meta name="description" content="${esc(home.description)}">
${site.url ? `<link rel="canonical" href="${esc(site.url)}">` : ''}
<meta name="theme-color" content="#F3EEE2">
<link rel="icon" href="assets/logo/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="assets/logo/apple-touch-icon.png">
<link rel="preload" href="assets/fonts/kufi.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/naskh-ar.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://images.weserv.nl" crossorigin>
<meta property="og:type" content="website">
<meta property="og:locale" content="ar_YE">
<meta property="og:site_name" content="${esc(markaz.shortName)}">
<meta property="og:title" content="${esc(home.title)}">
<meta property="og:description" content="${esc(home.description)}">
${site.url ? `<meta property="og:url" content="${esc(site.url)}">` : ''}
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(data.image(site.ogImage).alt)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<style>${css}</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="star-mark" viewBox="-50 -50 100 100">${motifs.mark}</symbol>
</svg>

<header class="masthead">
  <img class="masthead__logo" src="assets/logo/logo-96.webp" srcset="assets/logo/logo-96.webp 1x, assets/logo/logo-192.webp 2x" width="56" height="56" alt="شعار ${esc(markaz.shortName)}">
  <p class="masthead__name">${esc(markaz.shortName)}<span>${esc(markaz.location.display)}</span></p>
</header>

<main>
  <section class="opening">
    <svg class="opening__star" viewBox="-50 -50 100 100" aria-hidden="true">${motifs.star}</svg>
    <h1>${esc(home.opening.heading)}</h1>
    <p class="lead">${esc(home.opening.lead)}</p>
  </section>

  <section class="sec" aria-labelledby="h-beginning">
    ${marker(home.beginning.marker)}
    <div class="sec__body">
      <h2 id="h-beginning">${esc(home.beginning.heading)}</h2>
      ${home.beginning.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${figure(data, home.beginning.image, '(min-width: 760px) 26rem, 100vw')}
    </div>
  </section>

  <section class="sec" aria-labelledby="h-branches">
    ${marker(home.branches.marker)}
    <div class="sec__body">
      <h2 id="h-branches">${esc(home.branches.heading)}</h2>
      <p>${esc(home.branches.intro)} <strong class="branches">${esc(listAr(furuu.map((f) => f.name)))}</strong>.</p>
      ${home.branches.paragraphs.map((p) => `<p>${fill(p, vars)}</p>`).join('')}
      <div class="pair">
        ${home.branches.images.map((im) => figure(data, im, '(min-width: 760px) 24rem, 60vw')).join('')}
      </div>
    </div>
  </section>

  <section class="sec sec--ink" aria-labelledby="h-khatimun">
    ${marker(home.khatimun.marker)}
    <div class="sec__body">
      <h2 id="h-khatimun">${esc(home.khatimun.heading)}</h2>
      <blockquote class="ayah">
        <p>﴿${esc(home.khatimun.ayah)}﴾</p>
        <cite>${esc(home.khatimun.ayahRef)}</cite>
      </blockquote>
      <ol class="chain" aria-hidden="true">${stars}</ol>
      ${home.khatimun.paragraphs.map((p) => `<p>${fill(p, vars)}</p>`).join('')}
      ${figure(data, home.khatimun.image, '(min-width: 760px) 32rem, 100vw')}
    </div>
  </section>

  <section class="sec" aria-labelledby="h-voice">
    <div class="sec__body">
      <h2 id="h-voice">${esc(v.heading)}</h2>
      ${v.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${v.audio ? `<figure class="audio">
        <figcaption>${esc(v.audioLabel)}${v.audioMeta ? ` <span>(${esc(v.audioMeta)})</span>` : ''}</figcaption>
        <audio controls preload="none"><source src="${esc(v.audio)}" type="audio/mp4"><a href="${esc(v.audio)}">${esc(v.audioLabel)}</a></audio>
      </figure>` : ''}
      <a class="video" href="https://www.youtube.com/watch?v=${esc(v.videoId)}" data-video="${esc(v.videoId)}">
        <img src="${esc(ytThumb)}" width="480" height="360" alt="" loading="lazy" decoding="async">
        <span class="video__label"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>${esc(v.videoLabel)}</span>
      </a>
    </div>
  </section>

  <section class="sec" aria-labelledby="h-programs">
    <div class="sec__body">
      <h2 id="h-programs">${esc(home.programs.heading)}</h2>
      <p>${esc(home.programs.intro)}</p>
      <dl class="programs">
        ${anshita.map((a) => `<div><dt>${esc(a.name)}</dt><dd>${esc(a.desc)}</dd></div>`).join('')}
      </dl>
    </div>
  </section>

  <section class="sec" aria-labelledby="h-partner">
    <div class="sec__body">
      <h2 id="h-partner">${esc(home.partnership.heading)}</h2>
      <p class="lead">${esc(home.partnership.intro)}</p>
      <div class="partner">
        <div>
          <h3>${esc(home.partnership.kafalatHeading)}</h3>
          <ul>${markaz.support.kafalat.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>
          <h3>${esc(home.partnership.inKindHeading)}</h3>
          <ul>${markaz.support.inKind.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>
        </div>
        ${figure(data, home.partnership.image, '(min-width: 760px) 14rem, 50vw')}
      </div>
      ${markaz.support.channels.accounts.status === 'pending' ? `<p class="note">${esc(home.partnership.pendingChannels)}</p>` : ''}
    </div>
  </section>
</main>

<footer class="colophon">
  <p class="colophon__name">${esc(markaz.name)}</p>
  <p>عزلة ${esc(markaz.location.uzla)}، مديرية ${esc(markaz.location.district)}، محافظة ${esc(markaz.location.governorate)}</p>
  <p><a href="${esc(markaz.links.youtube)}">قناة المركز على يوتيوب</a></p>
</footer>
<script>${js}</script>
</body>
</html>
`;
}
