// Silent loops: short muted clips of the real gesture, with a pause control.
//
// Markup:
//   <figure class="loop">
//     <video muted loop playsinline preload="none" width="W" height="H" poster="assets/loop-x.webp" aria-label="...">
//       <source src="assets/loop-x.av1.mp4" type='video/mp4; codecs="av01.0.05M.08"'>
//       <source src="assets/loop-x.mp4" type='video/mp4; codecs="avc1.640028"'>
//     </video>
//     <button class="loop-toggle" type="button" aria-label="Pause the animation"></button>
//   </figure>
//
// A loop plays while it is on screen. Nothing downloads or moves for visitors who prefer reduced
// motion: they see the poster, and the button offers to play it. A loop the visitor paused stays paused.
// The button's label follows the page's language (<html lang>): English, or French on French pages.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const label = document.documentElement.lang.startsWith('fr')
    ? { pause: "Mettre l'animation en pause", play: "Lire l'animation" }
    : { pause: 'Pause the animation', play: 'Play the animation' };

  document.querySelectorAll('.loop').forEach(loop => {
    const video = loop.querySelector('video');
    const button = loop.querySelector('.loop-toggle');
    if (!video || !button) return;
    video.muted = true; // Autoplay needs the property, not only the attribute.
    let wantsToPlay = !reduced.matches; // Whether the loop plays when on screen (the visitor's choice).
    let onScreen = false;

    function update() {
      if (wantsToPlay && onScreen) video.play().catch(() => {});
      else video.pause();
      button.setAttribute('aria-label', wantsToPlay ? label.pause : label.play);
      loop.classList.toggle('is-paused', !wantsToPlay);
    }

    button.addEventListener('click', () => { wantsToPlay = !wantsToPlay; update(); });
    reduced.addEventListener('change', () => { wantsToPlay = !reduced.matches; update(); });
    new IntersectionObserver(entries => {
      onScreen = entries.some(e => e.isIntersecting);
      update();
    }, { rootMargin: '200px 0px' }).observe(loop);
    update();
  });
})();
