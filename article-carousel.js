(() => {
  const slides = {
    fresh: [
      [['carousel-cat', 'Мини-татуировка кота на предплечье']],
      [['carousel-stars', 'Маленькие звёзды на плече'], ['carousel-flower', 'Красный цветок тонкой линией']],
      [['carousel-red-star', 'Красная звезда на коже'], ['carousel-arm', 'Мини-татуировки на руке']]
    ],
    healed: [
      [['carousel-hands', 'Чёрно-белый портрет с татуировками на запястьях'], ['carousel-seated', 'Чёрно-белый портрет с цветком на предплечье']],
      [['carousel-closeup', 'Чёрно-белый портрет с мини-татуировками на руках']]
    ]
  };

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const delay = 9000;
  for (const gallery of document.querySelectorAll('.article-photos[data-carousel]')) {
    const controls = gallery.querySelector('.article-carousel-controls');
    const pause = controls.querySelector('[data-carousel-pause]');
    const next = controls.querySelector('[data-carousel-next]');
    const images = [...gallery.querySelectorAll('img')];
    const tracks = slides[gallery.dataset.carousel].map((track, i) => [
      [images[i].getAttribute('src'), images[i].alt],
      ...track.map(([file, alt]) => ['article-assets/' + file + '.webp', alt])
    ]);
    let paused = motion.matches;
    let visible = false;
    let pending = false;
    let timer;
    let frame = 0;

    function schedule() {
      clearTimeout(timer);
      if (!paused && visible && !document.hidden) {
        timer = setTimeout(() => advance(true), delay);
      }
    }

    async function advance(automatic) {
      if (pending) return;
      clearTimeout(timer);
      pending = true;
      const nextFrame = frame + 1;
      try {
        const choices = tracks.map(track => track[nextFrame % track.length]);
        await Promise.all(choices.map(([src]) => {
          const image = new Image();
          image.src = src;
          return image.decode();
        }));
        if (automatic && (paused || !visible || document.hidden)) return;

        frame = nextFrame;
        images.forEach((image, i) => {
          const [src, alt] = choices[i];
          image.src = src;
          image.alt = alt;
          if (!motion.matches) image.animate([{opacity: .55}, {opacity: 1}], {duration: 750});
        });
      } catch {
        // Keep the current set of images and move past an unavailable frame.
        frame = nextFrame;
      } finally {
        pending = false;
        schedule();
      }
    }

    function setPaused(value) {
      paused = value;
      pause.textContent = paused ? 'Продолжить' : 'Пауза';
      schedule();
    }

    controls.hidden = false;
    setPaused(paused);
    pause.addEventListener('click', () => setPaused(!paused));
    next.addEventListener('click', () => advance(false));
    motion.addEventListener('change', event => setPaused(event.matches));
    document.addEventListener('visibilitychange', schedule);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(gallery);
  }
})();
