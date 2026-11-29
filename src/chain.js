// الحركة الوحيدة في الصفحة، وتحميل الفيديو عند النقر. الصفحة تعمل كاملة بدونه.
(() => {
  const chain = document.querySelector('.chain');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (chain && 'IntersectionObserver' in window && !calm) {
    chain.classList.add('is-waiting');
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { chain.classList.remove('is-waiting'); io.disconnect(); }
    }, { threshold: 0.6 });
    io.observe(chain);
  }

  for (const link of document.querySelectorAll('[data-video]')) {
    link.addEventListener('click', (ev) => {
      ev.preventDefault();
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`;
      frame.title = link.textContent.trim();
      frame.allow = 'autoplay; encrypted-media; picture-in-picture';
      frame.allowFullscreen = true;
      frame.className = 'video__frame';
      link.replaceWith(frame);
      frame.focus();
    });
  }
})();
