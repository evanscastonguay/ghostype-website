// Tutorial steps driven by the page's Chapter list.
//
// Markup:
//   <script type="application/json" id="chapters">[{ "id": "what", "title": "...", "start": 0 }, ...]</script>
//   <div class="chapters" data-player="PLAYER-ELEMENT-ID">
//     <article class="chapter" data-chapter="what">
//       <p class="chapter-time"></p> <h2></h2> <p class="chapter-text">...</p> <a class="watch">▶ Watch this part</a>
//       <figure class="chapter-picture">...</figure>
//     </article>
//   </div>
//
// For each Chapter it sets the step's anchor (id), heading, time and "Watch this part" link. The link
// plays the player from that Chapter. Opening the page at #<id> makes the player start at that Chapter.
(() => {
  const list = document.getElementById('chapters');
  const container = document.querySelector('.chapters[data-player]');
  if (!list || !container) return;
  const chapters = JSON.parse(list.textContent || '[]');
  const player = document.getElementById(container.dataset.player || '');
  if (!player) return;

  const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const youtubeUrl = start =>
    `https://www.youtube.com/watch?v=${encodeURIComponent(player.dataset.youtubeId || '')}${start > 0 ? `&t=${start}s` : ''}`;

  const steps = new Map([...container.querySelectorAll('.chapter')].map(step => [step.dataset.chapter, step]));
  for (const { id, title, start } of chapters) {
    const step = steps.get(id);
    if (!step) {
      console.error(`Chapter "${id}" has no step (<article class="chapter" data-chapter="${id}">).`);
      continue;
    }
    steps.delete(id);
    step.id = id;
    step.querySelector('h2').textContent = title;
    const time = step.querySelector('.chapter-time');
    time.textContent = clock(start);
    const watch = step.querySelector('.watch');
    watch.href = youtubeUrl(start);
    watch.addEventListener('click', event => {
      event.preventDefault();
      player.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.ghostypePlayer.play(player, start);
    });
  }
  for (const id of steps.keys()) console.error(`Step "${id}" is not in the Chapter list.`);

  // /tutorial#<id>: scroll to that step, and make the player start at its Chapter when played.
  function followHash() {
    const chapter = chapters.find(c => `#${c.id}` === location.hash);
    if (!chapter) return;
    player.dataset.start = String(chapter.start);
    document.getElementById(chapter.id)?.scrollIntoView();
  }
  followHash();
  window.addEventListener('hashchange', followHash);
})();
