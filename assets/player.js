// Shared click-to-play video player.
//
// Markup:
//   <div class="player" data-youtube-id="ID" data-title="...">
//     <button class="player-play" type="button" aria-label="Play ..."><img src="our-own-thumbnail.png" alt=""></button>
//   </div>
//
// Nothing loads from Google or YouTube until the visitor clicks. The click swaps the preview
// for the youtube-nocookie player, with autoplay and English captions on.
// Other scripts can start a player at a given second with ghostypePlayer.play(playerElement, seconds),
// or set data-start="SECONDS" on the player so that clicking it starts there. This module owns the
// YouTube URLs: ghostypePlayer.watchUrl(playerElement, seconds) is the player's video on YouTube.
(() => {
  function embedUrl(id, start) {
    const params = new URLSearchParams({
      autoplay: '1',
      cc_load_policy: '1',
      cc_lang_pref: 'en',
      rel: '0',
      playsinline: '1'
    });
    if (start > 0) params.set('start', String(Math.floor(start)));
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}`;
  }

  function watchUrl(player, start = 0) {
    const params = new URLSearchParams({ v: player.dataset.youtubeId || '' });
    if (start > 0) params.set('t', `${Math.floor(start)}s`);
    return `https://www.youtube.com/watch?${params}`;
  }

  function play(player, start = 0) {
    const iframe = document.createElement('iframe');
    iframe.src = embedUrl(player.dataset.youtubeId, start);
    iframe.title = player.dataset.title || 'Video';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    player.replaceChildren(iframe);
    player.classList.add('is-playing');
  }

  document.querySelectorAll('.player').forEach(player => {
    const button = player.querySelector('.player-play');
    if (button) button.addEventListener('click', () => play(player, Number(player.dataset.start) || 0));
  });

  window.ghostypePlayer = { play, watchUrl };
})();
