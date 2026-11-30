// تحسينات تفاعلية فقط: الصفحة تعمل كاملة بلا سكربت.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const ar = (s) => String(s).replace(/[0-9]/g, (d) => AR[d]);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---- الترويسة: تصير صلبة بعد البطل ----
  const head = $('[data-head]');
  const onScroll = () => head.classList.toggle('is-solid', scrollY > innerHeight * 0.6);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- قائمة الجوال ----
  const menuBtn = $('[data-menu]');
  const setMenu = (open) => {
    head.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  menuBtn.addEventListener('click', () => setMenu(!head.classList.contains('is-open')));
  $$('#nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && head.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });

  // ---- الظهور عند التمرير + العدّادات + السلسلة ----
  const countUp = (el) => {
    const end = Number(el.dataset.count);
    if (calm || !end) return;
    const dur = 1400, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = ar(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const chain = $('.chain');
  if ('IntersectionObserver' in window) {
    if (chain && !calm) chain.classList.add('is-waiting');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        el.classList.add('is-in');
        $$('[data-count]', el).forEach(countUp);
        if (el.matches('[data-count]')) countUp(el);
        if (el === chain) chain.classList.remove('is-waiting');
        io.unobserve(el);
      }
    }, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
    $$('[data-reveal]').forEach((el) => io.observe(el));
    $$('[data-count]').filter((el) => !el.closest('[data-reveal]')).forEach((el) => io.observe(el));
    if (chain) io.observe(chain);
  } else {
    $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
  }

  // ---- مشغّل الصوت ----
  const player = $('[data-player]');
  if (player) {
    const audio = $('[data-audio]', player);
    const btn = $('[data-play]', player);
    const seek = $('[data-seek]', player);
    const time = $('[data-time]', player);
    const fmt = (s) => ar(`${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
    player.classList.add('is-custom');
    btn.hidden = false;
    seek.parentElement.hidden = false;
    // الملاحظة لا تظهر إلا لمن رفض متصفحُه التشغيل أو تعذّر عليه تحميل الملف؛ وتختفي حين يبدأ الصوت
    const help = $('[data-sound-help]');
    const fail = () => { loading(false); player.classList.remove('is-playing'); if (help) help.hidden = false; };
    btn.addEventListener('click', () => {
      if (!audio.paused) return audio.pause();
      const p = audio.play();
      if (p) p.catch((err) => { if (err.name !== 'AbortError') fail(); });
    });
    audio.addEventListener('error', fail, true);
    audio.addEventListener('playing', () => { if (help) help.hidden = true; });
    audio.addEventListener('play', () => { player.classList.add('is-playing'); btn.setAttribute('aria-label', 'إيقاف مؤقت'); });
    audio.addEventListener('pause', () => { player.classList.remove('is-playing'); btn.setAttribute('aria-label', 'تشغيل'); });
    // على الاتصال الضعيف: «جارٍ التحميل…» حتى يبدأ الصوت فعلًا
    const meta = $('.player__meta', player);
    const metaText = meta.textContent;
    const loading = (on) => { player.classList.toggle('is-loading', on); meta.textContent = on ? 'جارٍ تحميل الكلمة…' : metaText; };
    audio.addEventListener('play', () => { if (audio.readyState < 3) loading(true); });
    audio.addEventListener('waiting', () => loading(true));
    audio.addEventListener('playing', () => loading(false));
    audio.addEventListener('pause', () => loading(false));
    audio.addEventListener('timeupdate', () => {
      if (!audio.duration) return;
      seek.value = (audio.currentTime / audio.duration) * 100;
      time.textContent = fmt(audio.currentTime);
    });
    seek.addEventListener('input', () => {
      if (audio.duration) audio.currentTime = (seek.value / 100) * audio.duration;
      else audio.addEventListener('loadedmetadata', () => { audio.currentTime = (seek.value / 100) * audio.duration; }, { once: true });
    });
  }

  // ---- المشاهد المتحركة ----
  // لا تُحمَّل مع «تقليل الحركة» أو «توفير البيانات» أو اتصال 2G؛ تبقى الصورة الثابتة كافية.
  const conn = navigator.connection || {};
  const motionOK = !calm && !conn.saveData && !/(^|-)2g$/.test(conn.effectiveType || '');
  const videos = $$('video[data-motion]');
  if (motionOK && videos.length && 'IntersectionObserver' in window) {
    const wide = () => innerWidth >= 900 && !/3g$/.test(conn.effectiveType || '');
    const start = (v) => {
      if (!v.src) {
        // ملاحظة: dataset لا يحوّل «-480» إلى src480، فنقرأ الخاصية مباشرة
        v.src = (wide() && v.getAttribute('data-src-720')) || v.getAttribute('data-src-480');
        v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
      }
      if (!v.userPaused) v.play().catch(() => {});
    };
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target;
        if (e.isIntersecting) start(v); else if (v.src) v.pause();
      }
    }, { rootMargin: '150px 0px' });
    // مشاهد الأقسام: عند اقترابها من الشاشة (أي بعد التمرير، فلا تمسّ قياس LCP)
    const heroVideo = $('.hero__video');
    videos.filter((v) => v !== heroVideo).forEach((v) => seen.observe(v));

    // مشهد البطل: يبدأ مع أول تفاعل من الزائر (لمس، تمرير، نقر، مفتاح).
    // السبب: Chrome يعدّ الصورة التي تملأ الشاشة خلفيةً لا «محتوى»، لكنه يعدّ أول إطار من الفيديو
    // محتوى؛ فلو بدأ المقطع تلقائيًّا لصار هو «أكبر عنصر» (LCP) متأخّرًا. وقياس LCP يتوقّف عند أول تفاعل،
    // فيبدأ المشهد بعده دون أن يُبطئ تقييم الصفحة.
    if (heroVideo) {
      let armed = false;
      const arm = () => {
        if (armed) return;
        armed = true;
        if (scrollY < innerHeight) start(heroVideo); // البطل ظاهرٌ الآن
        seen.observe(heroVideo); // ثم يتوقّف ويستأنف مع التمرير
      };
      for (const ev of ['scroll', 'wheel', 'pointerdown', 'keydown', 'touchstart']) addEventListener(ev, arm, { once: true, passive: true });
      // تهيئة مبكرة بلا تحميل: نطلب بيانات المقطع الأولى فقط حين يخمد الاتصال، ليبدأ فورًا عند التفاعل
      const warm = () => { if (!armed && !heroVideo.src) { heroVideo.preload = 'metadata'; heroVideo.src = (wide() && heroVideo.getAttribute('data-src-720')) || heroVideo.getAttribute('data-src-480'); heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-on'), { once: true }); } };
      ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(warm, { timeout: 4000 });
    }

    // زرّ إيقاف المشهد (لكل قسم فيه مشهد خلفي)
    for (const btn of $$('[data-motion-toggle]')) {
      const v = $('video[data-motion]', btn.parentElement);
      if (!v) continue;
      btn.hidden = false;
      btn.addEventListener('click', () => {
        v.userPaused = !v.userPaused;
        if (v.userPaused) v.pause(); else start(v);
        btn.classList.toggle('is-paused', v.userPaused);
        btn.setAttribute('aria-label', v.userPaused ? 'تشغيل المشهد المتحرك' : 'إيقاف المشهد المتحرك');
      });
    }
  }

  // ---- «شاهد بالصوت»: يوتيوب داخل نافذة، بلا تحميل مسبق ----
  const yt = $('[data-yt-dialog]');
  if (yt && typeof yt.showModal === 'function') {
    const frame = $('[data-yt-frame]', yt);
    let opener = null;
    $$('[data-yt]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      opener = a;
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.yt}?autoplay=1&rel=0`;
      f.title = a.textContent.trim();
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      frame.replaceChildren(f);
      $$('audio').forEach((x) => x.pause());
      yt.showModal();
    }));
    $('[data-yt-close]', yt).addEventListener('click', () => yt.close());
    yt.addEventListener('click', (e) => { if (e.target === yt) yt.close(); });
    yt.addEventListener('close', () => { frame.replaceChildren(); opener?.focus(); });
  }

  // ---- عارض الصور ----
  const dlg = $('[data-lightbox-dialog]');
  if (dlg && typeof dlg.showModal === 'function') {
    const img = $('[data-lb-img]', dlg);
    const cap = $('[data-lb-cap]', dlg);
    let group = [], index = 0, opener = null;
    const show = (i) => {
      index = (i + group.length) % group.length;
      const a = group[index];
      img.src = a.href;
      img.alt = a.dataset.caption || '';
      cap.textContent = a.dataset.caption || '';
    };
    $$('[data-lightbox]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      opener = a;
      group = $$(`[data-lightbox="${a.dataset.lightbox}"]`);
      show(group.indexOf(a));
      dlg.showModal();
    }));
    $('[data-lb-close]', dlg).addEventListener('click', () => dlg.close());
    $('[data-lb-next]', dlg).addEventListener('click', () => show(index + 1));
    $('[data-lb-prev]', dlg).addEventListener('click', () => show(index - 1));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', (e) => {
      // في الاتجاه من اليمين لليسار: السهم الأيسر = التالي
      if (e.key === 'ArrowLeft') show(index + 1);
      if (e.key === 'ArrowRight') show(index - 1);
    });
    dlg.addEventListener('close', () => { img.removeAttribute('src'); opener?.focus(); });
    let x0 = null;
    dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(index + (dx > 0 ? 1 : -1));
      x0 = null;
    });
  }
})();
