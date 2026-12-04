// Tutorial steps driven by the page's Chapter list.
//
// Markup:
//   <script type="application/json" id="chapters">[{ "id": "what", "title": "...", "start": 0 }, ...]</script>
//   <div class="chapters" data-player="PLAYER-ELEMENT-ID">
//     <article class="chapter" data-chapter="what">
//       <p class="chapter-time">0:19</p> <h2>Title</h2> <p class="chapter-text">...</p> <a class="watch">▶ Watch this part</a>
//       <figure class="chapter-picture">...</figure>
//     </article>
//   </div>
//
// The heading and time are already in the HTML (written from the Media record by ghostype-chrome's
// npm run media, so they show without JavaScript); the script sets them again from the Chapter list,
// which stays the one source. For each Chapter it sets the step's anchor (id), heading, time and
// "Watch this part" link. The link plays the player from that Chapter. Opening the page at #<id> makes the player start at that Chapter.
(() => {
  const chapterList = document.getElementById('chapters');
  const stepsContainer = document.querySelector('.chapters[data-player]');
  if (!chapterList || !stepsContainer) return;
  const chapters = JSON.parse(chapterList.textContent || '[]');
  const player = document.getElementById(stepsContainer.dataset.player || '');
  if (!player) return;

  const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  const steps = new Map([...stepsContainer.querySelectorAll('.chapter')].map(step => [step.dataset.chapter, step]));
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
    time.textContent = formatTime(start);
    const watch = step.querySelector('.watch');
    watch.href = window.ghostypePlayer.watchUrl(player, start);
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
