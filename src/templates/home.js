// قالب الصفحة الرئيسية. كل نصّ وكل رقم يأتي من data/؛ القالب يحمل البنية فقط.

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** أرقام عربية مشرقية لنصوص العرض. */
const ar = (s) => String(s).replace(/[0-9]/g, (d) => AR_DIGITS[d]);

/** نصّ عرض: هروب + أرقام عربية. */
const t = (s) => ar(esc(s));

/** يستبدل {key} بقيمته من vars، ثم يحوّل الأرقام. */
const makeFill = (vars, raw = {}) => (text, extra = {}) =>
  ar(esc(text).replace(/\{(\w+)\}/g, (_, k) => {
    if (k in raw) return raw[k]; // وسمٌ جاهز (مثل اسم المؤسِّسة المميَّز)
    const all = { ...vars, ...extra };
    if (!(k in all)) throw new Error(`متغيّر غير معرّف في النص: {${k}}`);
    return esc(all[k]);
  }));

// ---- الصور عبر weserv (انظر DESIGN.md) ----
const SRC = (id) => `https://images.weserv.nl/?url=https://lh3.googleusercontent.com/d/${id}%3Dw2000`;
/** رابط مقصوص بنسبة ثابتة. */
const cropUrl = (id, w, [rw, rh], q = 62) =>
  `${SRC(id)}&w=${w}&h=${Math.round((w * rh) / rw)}&fit=cover&a=attention&q=${q}&output=webp&we`;
/** رابط بالعرض فقط (يحافظ على النسبة الأصلية). */
const TRIM = new Set();
const widthUrl = (id, w, q = 62) => `${SRC(id)}${TRIM.has(id) ? '&trim=12' : ''}&w=${w}&q=${q}&output=webp&we`;

const srcset = (fn, widths) => widths.map((w) => `${esc(fn(w))} ${w}w`).join(', ');

export function renderHome(data, { css, js, motifs, icons }) {
  const { site, markaz, furuu, anshita, hafalat, injazat, home } = data;
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const dateAr = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
  const s = markaz.stats;
  const latest = [...hafalat].sort((a, b) => b.year - a.year)[0];
  const vars = {
    ...s,
    startYear: markaz.startYear,
    location: markaz.location.display,
    year: latest.year,
    batchCount: latest.graduatesCount,
  };
  const founderName = [markaz.founder.title, markaz.founder.name].filter(Boolean).join(' ');
  const fill = makeFill(vars, { founder: `<strong class="founder">${esc(founderName)}</strong>` });
  const ORDINALS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
  const ordinal = (n) => ORDINALS[n - 1] || String(n);
  for (const g of [...home.halaqat.gallery, ...home.hafl.gallery]) if (g.trim) TRIM.add(g.id);

  const icon = (name, cls = '') => {
    if (!icons[name]) throw new Error(`أيقونة غير موجودة: ${name}`);
    return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  };
  const star = (cls = '') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><use href="#star-mark"/></svg>`;

  /** صورة مقصوصة بنسبة ثابتة. */
  const cropImg = ({ id, ratio }, sizes, { eager = false, widths = [480, 800, 1200] } = {}) => {
    const img = data.image(id);
    const [rw, rh] = ratio;
    return `<img src="${esc(cropUrl(id, 800, ratio))}" srcset="${srcset((w) => cropUrl(id, w, ratio), widths)}" sizes="${sizes}"
      width="${rw * 100}" height="${rh * 100}" alt="${esc(img.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  };

  /** بلاطة معرض: تملأ خليّتها، وتفتح الصورة كاملة عند النقر (أو رابطها بلا سكربت). */
  const tile = ({ id, span }, group, sizes) => {
    const img = data.image(id);
    return `<a class="tile${span ? ` tile--${span}` : ''}" href="${esc(widthUrl(id, 1600, 72))}" data-lightbox="${group}" data-caption="${esc(img.alt)}">
      <img src="${esc(widthUrl(id, 800))}" srcset="${srcset((w) => widthUrl(id, w), [400, 800, 1200])}" sizes="${sizes}"
        width="800" height="600" alt="${esc(img.alt)}" loading="lazy" decoding="async">
      <span class="tile__zoom">${icon('sparkles')}</span>
    </a>`;
  };

  const quote = ({ text, ref }, cls = '') =>
    `<figure class="verse ${cls}"><blockquote><p>﴿${t(text)}﴾</p></blockquote><figcaption>${t(ref)}</figcaption></figure>`;
  const hadith = ({ text, ref }, cls = '') =>
    `<figure class="hadith ${cls}"><blockquote><p>«${t(text)}»</p></blockquote><figcaption>${t(ref)}</figcaption></figure>`;

  // ---- المشاهد المتحركة: صامتة، تتكرّر، لا تُحمَّل إلا عند الحاجة وعلى اتصالٍ يحتملها ----
  const motion = (vid, cls, { after = 'view', poster } = {}) =>
    `<video class="motion ${cls}" data-motion="${after}" data-src-480="${esc(vid.src480)}"${vid.src720 ? ` data-src-720="${esc(vid.src720)}"` : ''}
      ${poster ? `poster="${esc(poster)}"` : ''} muted loop playsinline disablepictureinpicture preload="none" aria-hidden="true" tabindex="-1"></video>`;
  const motionToggle = () =>
    `<button class="motion-toggle" type="button" data-motion-toggle aria-label="إيقاف المشهد المتحرك" hidden>
      <span class="motion-toggle__pause">${icon('pause')}</span><span class="motion-toggle__play">${icon('play')}</span>
    </button>`;
  /** زرّ «شاهد بالصوت»: يفتح يوتيوب داخل الصفحة، وبلا سكربت يفتح الرابط مباشرة. */
  const watch = (id, label, cls = '', about = '') =>
    `<a class="watch ${cls}" href="https://www.youtube.com/watch?v=${esc(id)}" data-yt="${esc(id)}"${about ? ` aria-label="${esc(label)}: ${esc(about)}"` : ''}>${icon('play')}${t(label)}</a>`;

  const head = ({ kicker, heading }, id, cls = '') =>
    `<header class="sec-head ${cls}"><p class="kicker">${star('kicker__star')}${fill(kicker)}</p><h2 id="${id}">${fill(heading)}</h2></header>`;

  // ---- السلسلة ----
  const total = s.khatimunCumulative;
  const fresh = latest.graduatesCount;
  const chain = Array.from({ length: total }, (_, i) => {
    const isNew = i >= total - fresh;
    return `<li class="chain__star${isNew ? ' is-new' : ''}"${isNew ? ` style="--i:${i - (total - fresh)}"` : ''}>${star()}</li>`;
  }).join('');

  // ---- البطل ----
  const h = home.hero;
  const heroTall = { id: h.imageTall.id, ratio: [4, 5] };
  const heroWide = { id: h.imageWide.id, ratio: [16, 9] };
  const heroWideSet = srcset((w) => cropUrl(heroWide.id, w, heroWide.ratio, 60), [960, 1440, 1920]);
  const heroTallSet = srcset((w) => cropUrl(heroTall.id, w, heroTall.ratio, 60), [480, 800, 1080]);

  // بطاقة المشاركة: JPEG ثابت 1200×630 على نطاق الموقع (واتساب لا يعرض WebP ولا روابط التحويل بثبات)
  const ogImage = `${site.url}${site.ogImage}`;
  const shareTitle = home.shareTitle || home.title;

  // واتساب الإدارة: مصدر واحد في data/markaz.json
  const sh0 = home.share;
  const wa = markaz.support.channels.whatsapp;
  const waOK = wa && wa.status === 'approved' && wa.number;
  const waHref = waOK ? `https://wa.me/${wa.number.replace(/\D/g, '')}?text=${encodeURIComponent(sh0.whatsappMessage || '')}` : '';

  // ---- البيانات المنظّمة: حقائق من data/ فقط، بلا تقييمات ولا مراجعات ----
  const orgId = `${site.url}#org`;
  const address = {
    '@type': 'PostalAddress',
    addressLocality: `${markaz.location.uzla}، ${markaz.location.district}`,
    addressRegion: markaz.location.governorate,
    addressCountry: 'YE',
  };
  const graph = [
    {
      '@type': ['EducationalOrganization', 'NGO'],
      '@id': orgId,
      name: markaz.name,
      alternateName: [markaz.shortName, `${markaz.shortName} جبل حبشي`, `${markaz.shortName} تعز`],
      url: site.url,
      logo: { '@type': 'ImageObject', url: `${site.url}assets/logo/logo-512.png`, width: 512, height: 512 },
      image: ogImage,
      description: home.description,
      foundingDate: String(markaz.startYear),
      founder: { '@type': 'Person', name: markaz.founder.name, ...(markaz.founder.title ? { honorificPrefix: markaz.founder.title } : {}) },
      address,
      areaServed: { '@type': 'Place', name: `${markaz.location.district}، ${markaz.location.governorate}`, address },
      knowsAbout: anshita.map((a) => a.name),
      sameAs: [markaz.links.youtube],
      ...(waOK ? { telephone: wa.number, contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: wa.number, availableLanguage: 'ar', url: `https://wa.me/${wa.number.replace(/\D/g, '')}` } } : {}),
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}#website`,
      url: site.url,
      name: markaz.shortName,
      alternateName: markaz.name,
      inLanguage: site.lang,
      publisher: { '@id': orgId },
    },
    {
      '@type': 'WebPage',
      '@id': `${site.url}#webpage`,
      url: site.url,
      name: home.title,
      description: home.description,
      inLanguage: site.lang,
      isPartOf: { '@id': `${site.url}#website` },
      about: { '@id': orgId },
      primaryImageOfPage: ogImage,
    },
    // الحفل السنوي: يُضاف حدثًا فقط إن كان تاريخه موثّقًا في hafalat.json
    ...hafalat.filter((x) => x.date).map((x) => ({
      '@type': 'Event',
      name: `${x.title} — ${markaz.shortName}`,
      description: `تكريم الدفعة ${x.batch === 4 ? 'الرابعة' : x.batch} من حفظة القرآن الكريم في ${markaz.shortName}: ${x.graduatesCount} حافظًا وحافظة.`,
      startDate: x.date,
      endDate: x.date,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: `${markaz.location.uzla}، ${markaz.location.district}، ${markaz.location.governorate}`, address },
      image: ogImage,
      organizer: { '@id': orgId },
      isAccessibleForFree: true,
      performer: { '@type': 'PerformingGroup', name: `خاتمو وخاتمات الدفعة ${x.batch === 4 ? 'الرابعة' : x.batch} — ${markaz.shortName}` },
    })),
  ];
  const jsonLd = { '@context': 'https://schema.org', '@graph': graph };

  const v = home.voice;
  const sh = home.share;

  return `<!doctype html>
<html lang="${site.lang}" dir="${site.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(home.title)}</title>
<meta name="description" content="${esc(home.description)}">
${site.url ? `<link rel="canonical" href="${esc(site.url)}">` : ''}
<meta name="theme-color" content="#1C140D">
<link rel="icon" href="assets/logo/logo-512.png" sizes="512x512" type="image/png">
<link rel="icon" href="assets/logo/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="assets/logo/apple-touch-icon.png">
<link rel="preconnect" href="https://images.weserv.nl" crossorigin>
<link rel="preload" as="image" media="(max-width: 700px)" imagesrcset="${heroTallSet}" imagesizes="100vw" fetchpriority="high">
<link rel="preload" as="image" media="(min-width: 701px)" imagesrcset="${heroWideSet}" imagesizes="100vw" fetchpriority="high">
<link rel="preload" href="assets/fonts/messiri.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/plex-400.woff2" as="font" type="font/woff2" crossorigin>
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
${site.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:locale" content="ar_AR">
<meta property="og:site_name" content="${esc(markaz.name)}">
<meta property="og:title" content="${esc(shareTitle)}">
<meta property="og:description" content="${esc(home.description)}">
${site.url ? `<meta property="og:url" content="${esc(site.url)}">` : ''}
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:secure_url" content="${esc(ogImage)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(site.ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(shareTitle)}">
<meta name="twitter:description" content="${esc(home.description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<meta name="twitter:image:alt" content="${esc(site.ogImageAlt)}">
<link rel="image_src" href="${esc(ogImage)}">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<script>document.documentElement.classList.add('js')</script>
<style>${css}</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="star-mark" viewBox="-50 -50 100 100">${motifs.mark}</symbol>
  <symbol id="star-line" viewBox="-50 -50 100 100">${motifs.star}</symbol>
</svg>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>

<header class="site-head" data-head>
  <div class="site-head__in">
    <a class="brand" href="#top" aria-label="${esc(markaz.name)}، الصفحة الرئيسية">
      <img src="assets/logo/logo-96.webp" srcset="assets/logo/logo-96.webp 1x, assets/logo/logo-192.webp 2x" width="48" height="48" alt="">
      <span class="brand__name">${esc(markaz.shortName)}<small>${esc(markaz.location.display)}</small></span>
    </a>
    <nav class="nav" id="nav" aria-label="أقسام الصفحة">
      <ul>${home.nav.map((n) => `<li><a href="${esc(n.href)}">${esc(n.label)}</a></li>`).join('')}</ul>
      <a class="btn btn--gold nav__cta" href="${esc(home.navCta.href)}">${icon('hand-heart')}${esc(home.navCta.label)}</a>
    </nav>
    <button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false" data-menu>
      <span class="menu-btn__open">${icon('menu')}</span><span class="menu-btn__close">${icon('x')}</span>
      <span class="sr">القائمة</span>
    </button>
  </div>
</header>

<main id="main">
  <section class="hero" id="top" aria-labelledby="h-hero">
    <picture class="hero__media">
      <source media="(max-width: 700px)" srcset="${heroTallSet}" sizes="100vw">
      <img src="${esc(cropUrl(heroWide.id, 1440, heroWide.ratio, 60))}" srcset="${heroWideSet}" sizes="100vw"
        width="1600" height="900" alt="${esc(data.image(heroWide.id).alt)}" fetchpriority="high" decoding="async">
    </picture>
    ${motion(h.video, 'hero__video', { after: 'load' })}
    <div class="hero__shade"></div>
    ${motionToggle()}
    <div class="hero__in">
      <p class="hero__ayah" lang="ar">﴿${t(h.ayah.text)}﴾<span>${t(h.ayah.ref)}</span></p>
      <h1 id="h-hero">${t(h.heading)}</h1>
      ${h.lead ? `<p class="hero__lead">${fill(h.lead)}</p>` : ''}
      <div class="hero__actions">
        <a class="btn btn--gold btn--lg" href="${esc(h.primary.href)}">${icon('volume-2')}${t(h.primary.label)}</a>
        ${h.secondary ? `<a class="btn btn--ghost btn--lg" href="${esc(h.secondary.href)}">${t(h.secondary.label)}</a>` : ''}
      </div>
    </div>
    <a class="hero__down" href="#impact" aria-label="انزل إلى الأثر">${icon('arrow-down')}</a>
  </section>

  <div class="band" aria-hidden="true"></div>

  <section class="impact" id="impact" aria-labelledby="h-impact">
    <div class="wrap">
      ${head(home.impact, 'h-impact', 'sec-head--center')}
      <ul class="stats">
        ${home.impact.items.map((it) => `<li class="stat" data-reveal>
          ${star('stat__mark')}
          <span class="stat__num" data-count="${s[it.key]}">${ar(s[it.key])}</span>
          <span class="stat__label">${fill(it.label)}</span>
        </li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="story" id="story" aria-labelledby="h-story">
    <div class="wrap story__grid">
      <div class="story__text" data-reveal>
        ${head(home.story, 'h-story')}
        ${home.story.paragraphs.map((p) => `<p>${fill(p)}</p>`).join('')}
        <ol class="timeline">
          ${[
            home.story.timelineStart,
            // دفعات الحفل السنوي من hafalat.json؛ كل دفعة جديدة تُضاف هنا وحدها
            ...[...hafalat].sort((a, b) => a.year - b.year).map((x) => ({
              year: String(x.year),
              title: fill(home.story.timelineBatch.title, { ordinal: ordinal(x.batch) }),
              text: fill(home.story.timelineBatch.text, { count: x.graduatesCount }),
              ready: true,
            })),
            home.story.timelineNow,
          ].map((x) => `<li>
            <span class="timeline__node">${star()}</span>
            <span class="timeline__year">${fill(x.year)}</span>
            <strong>${x.ready ? x.title : fill(x.title)}</strong>
            <span>${x.ready ? x.text : fill(x.text)}</span>
          </li>`).join('')}
        </ol>
        <p class="branches__label">${t(home.story.branchesLabel)}</p>
        <ul class="branches">${furuu.map((f) => `<li>${icon('map-pin')}${t(f.name)}</li>`).join('')}</ul>
      </div>
      <div class="story__media" data-reveal>
        <svg class="story__ornament" viewBox="0 0 100 100" aria-hidden="true"><use href="#star-line"/></svg>
        <figure class="story__main">${cropImg(home.story.images[0], '(min-width: 900px) 28rem, 80vw')}</figure>
        <figure class="story__inset">${cropImg(home.story.images[1], '(min-width: 900px) 14rem, 40vw', { widths: [320, 480, 800] })}</figure>
      </div>
    </div>
  </section>

  <section class="halaqat" id="halaqat" aria-labelledby="h-halaqat">
    <div class="wrap">
      <div class="halaqat__top">
        <div data-reveal>
          ${head(home.halaqat, 'h-halaqat')}
          <p class="lead">${fill(home.halaqat.lead)}</p>
        </div>
        ${quote(home.halaqat.ayah, 'verse--side')}
      </div>
      <div class="bento" data-reveal>
        ${home.halaqat.gallery.map((g) => tile(g, 'halaqat', g.span === 'wide' ? '(min-width: 900px) 36rem, 100vw' : '(min-width: 900px) 18rem, 50vw')).join('')}
      </div>
      <div class="duo">
        <article class="card card--mothers" data-reveal>
          <figure class="card__media">${cropImg(home.halaqat.mothers.image, '(min-width: 900px) 34rem, 100vw', { widths: [480, 640] })}</figure>
          <div class="card__body">
            ${quote(home.halaqat.mothers.ayah, 'verse--inline')}
            <h3>${t(home.halaqat.mothers.heading)}</h3>
            <p>${fill(home.halaqat.mothers.text)}</p>
          </div>
        </article>
        <article class="card card--dark" data-reveal>
          <span class="card__badge">${icon('graduation-cap')}</span>
          <h3>${t(home.halaqat.teachers.heading)}</h3>
          <p>${fill(home.halaqat.teachers.text)}</p>
          ${hadith(home.halaqat.teachers.hadith, 'hadith--gold')}
          <p class="card__big"><span data-count="${s.teachers}">${ar(s.teachers)}</span> <small>معلّمًا ومعلّمة</small></p>
        </article>
      </div>
    </div>
  </section>

  <section class="hafl" id="hafl" aria-labelledby="h-hafl">
    <div class="wrap">
      <div class="hafl__top">
        <div data-reveal>
          ${head(home.hafl, 'h-hafl', 'sec-head--light')}
          ${quote(home.hafl.ayah, 'verse--light')}
          <p class="lead">${fill(home.hafl.lead)}</p>
        </div>
        <div class="hafl__count" data-reveal>
          <p class="hafl__num"><span data-count="${fresh}">${ar(fresh)}</span></p>
          <p class="hafl__numlabel">${t(home.hafl.bigNumberLabel)}</p>
          <ol class="chain" aria-hidden="true">${chain}</ol>
          <p class="hafl__chaincap">${fill(home.hafl.chainCaption)}</p>
        </div>
      </div>
      <div class="film" data-reveal>
        ${home.hafl.gallery.map((g) => tile(g, 'hafl', g.span === 'hero' ? '(min-width: 900px) 48rem, 85vw' : '(min-width: 900px) 24rem, 70vw')).join('')}
      </div>
      <div class="hafl__foot">
        ${watch(home.hafl.watch.youtubeId, home.hafl.watch.label, 'watch--light')}
      </div>
    </div>
  </section>

  <section class="injazat" id="injazat" aria-labelledby="h-injazat">
    <div class="wrap">
      ${head(home.injazat, 'h-injazat', 'sec-head--center')}
      <p class="lead lead--center">${t(home.injazat.lead)}</p>
      <div class="injazat__grid">
        ${injazat.map((x) => `<article class="feat" data-reveal>
          <div class="feat__media">
            <img src="${esc(x.poster)}" width="854" height="480" alt="${esc(x.posterAlt)}" loading="lazy" decoding="async">
            ${motion({ src480: x.clip }, 'feat__video')}
            ${x.date ? `<time class="feat__date" datetime="${esc(x.date)}">${t(dateAr(x.date))}</time>` : ''}
          </div>
          <div class="feat__body">
            <h3>${t(x.title)}</h3>
            <p>${t(x.text)}</p>
            ${watch(x.youtubeId, home.injazat.watchLabel, '', x.title)}
          </div>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <section class="voice" id="voice" aria-labelledby="h-voice">
    <div class="wrap voice__grid">
      <div data-reveal>
        ${head(v, 'h-voice')}
        <p class="lead">${fill(v.text)}</p>
        <div class="player" data-player>
          <button class="player__btn" type="button" data-play aria-label="تشغيل ${esc(v.audioTitle)}" hidden>
            <span class="player__play">${icon('play')}</span><span class="player__pause">${icon('pause')}</span>
          </button>
          <div class="player__info">
            <p class="player__title">${t(v.audioTitle)}</p>
            <p class="player__meta">${t(v.audioMeta)}</p>
            <div class="player__bar" hidden>
              <input type="range" min="0" max="100" step="0.1" value="0" aria-label="موضع التشغيل" data-seek>
              <span class="player__time" data-time>٠:٠٠</span>
            </div>
            <audio controls preload="none" data-audio><source src="${esc(v.audio)}" type="audio/mp4"><a href="${esc(v.audio)}">${t(v.audioTitle)}</a></audio>
          </div>
        </div>
        <p class="sound-help" data-sound-help role="status" hidden>${t(v.soundHelp)}</p>
        <a class="voice__yt" href="https://www.youtube.com/watch?v=${esc(v.videoId)}">${icon('youtube')}${t(v.videoLabel)}</a>
      </div>
      ${hadith(v.hadith, 'hadith--big')}
    </div>
  </section>

  <section class="programs" id="programs" aria-labelledby="h-programs">
    <div class="wrap">
      ${head(home.programs, 'h-programs', 'sec-head--center')}
      <p class="lead lead--center">${t(home.programs.lead)}</p>
      <ul class="prog">
        ${anshita.map((a) => `<li class="prog__item" data-reveal>
          <span class="prog__icon">${star('prog__star')}${icon(home.programs.icons[a.id] || 'book-open')}</span>
          <h3>${t(a.name)}</h3>
          <p>${t(a.desc)}</p>
        </li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="rahma" id="rahma" aria-labelledby="h-rahma">
    <img class="rahma__bg" src="${esc(widthUrl(home.rahma.image.id, 1200))}" srcset="${srcset((w) => widthUrl(home.rahma.image.id, w), [640, 1200, 1920])}" sizes="100vw"
      width="1600" height="1064" alt="${esc(data.image(home.rahma.image.id).alt)}" loading="lazy" decoding="async">
    ${motion(home.rahma.video, 'rahma__video')}
    <div class="rahma__shade"></div>
    ${motionToggle()}
    <div class="wrap rahma__in" data-reveal>
      ${head(home.rahma, 'h-rahma', 'sec-head--light')}
      <p class="lead">${t(home.rahma.text)}</p>
      ${watch(home.rahma.watch.youtubeId, home.rahma.watch.label, 'watch--light')}
      <div class="rahma__thumbs">
        ${home.rahma.thumbs.map((g) => tile(g, 'rahma', '(min-width: 900px) 12rem, 30vw')).join('')}
      </div>
    </div>
  </section>

  <section class="share" id="share" aria-labelledby="h-share">
    <div class="wrap">
      ${head(sh, 'h-share', 'sec-head--center')}
      ${quote(sh.ayah, 'verse--wide')}
      <p class="lead lead--center">${t(sh.lead)}</p>
      <ul class="kafalat">
        ${sh.kafalat.map((k) => `<li class="kafala" data-reveal>
          <span class="kafala__icon">${icon(k.icon)}</span>
          <h3>${t(k.name)}</h3>
          <p>${t(k.text)}</p>
        </li>`).join('')}
      </ul>
      <div class="share__foot">
        <div class="inkind" data-reveal>
          <h3>${t(sh.inKindHeading)}</h3>
          <ul>${markaz.support.inKind.map((k, i) => `<li>${icon(sh.inKindIcons[i] || 'package')}${t(k)}</li>`).join('')}</ul>
          ${waOK ? `<div class="wa">
            <p class="wa__note">${t(sh.whatsappNote)}</p>
            <a class="btn btn--wa" href="${esc(waHref)}" target="_blank" rel="noopener">${icon('message-circle')}${t(sh.whatsappCta)}</a>
            <p class="wa__num" dir="ltr">${esc(wa.display || wa.number)}</p>
          </div>` : ''}
          ${markaz.support.channels.accounts.status === 'pending' ? `<p class="pending">${icon('sparkles')}${t(sh.pendingChannels)}</p>` : ''}
        </div>
        <figure class="share__img" data-reveal>${cropImg(sh.image, '(min-width: 900px) 16rem, 60vw', { widths: [320, 480, 800] })}</figure>
      </div>
    </div>
  </section>
</main>

<footer class="site-foot">
  <div class="wrap site-foot__grid">
    <div class="site-foot__brand">
      <img src="assets/logo/logo-192.webp" width="88" height="88" alt="شعار ${esc(markaz.shortName)}" loading="lazy">
      <p class="site-foot__name">${esc(markaz.name)}</p>
      <p class="site-foot__ayah">﴿${t(home.footer.ayah)}﴾</p>
    </div>
    <div>
      <p class="site-foot__h">العنوان والتواصل</p>
      <p>${icon('map-pin')}عزلة ${t(markaz.location.uzla)}، مديرية ${t(markaz.location.district)}، محافظة ${t(markaz.location.governorate)}</p>
      ${waOK ? `<p><a href="${esc(waHref)}" target="_blank" rel="noopener">${icon('message-circle')}<span>${t(wa.label)}: <bdi dir="ltr">${esc(wa.display || wa.number)}</bdi></span></a></p>` : ''}
      <p><a href="${esc(markaz.links.youtube)}">${icon('youtube')}قناة المركز على يوتيوب</a></p>
    </div>
    <nav aria-label="روابط التذييل">
      <p class="site-foot__h">الأقسام</p>
      <ul>${[...home.nav, home.navCta].map((n) => `<li><a href="${esc(n.href)}">${esc(n.label)}</a></li>`).join('')}</ul>
    </nav>
  </div>
  <p class="site-foot__bar">© ${ar(new Date().getFullYear())} ${esc(markaz.name)}</p>
</footer>

<dialog class="lightbox" data-lightbox-dialog aria-label="عرض الصورة">
  <button class="lightbox__close" type="button" data-lb-close aria-label="إغلاق">${icon('x')}</button>
  <button class="lightbox__nav lightbox__prev" type="button" data-lb-prev aria-label="الصورة السابقة">${icon('arrow-down')}</button>
  <figure><img alt="" data-lb-img><figcaption data-lb-cap></figcaption></figure>
  <button class="lightbox__nav lightbox__next" type="button" data-lb-next aria-label="الصورة التالية">${icon('arrow-down')}</button>
</dialog>

<dialog class="yt" data-yt-dialog aria-label="مشاهدة الفيديو">
  <button class="lightbox__close" type="button" data-yt-close aria-label="إغلاق">${icon('x')}</button>
  <div class="yt__frame" data-yt-frame></div></dialog>

<script>${js}</script>
</body>
</html>
`;
}
