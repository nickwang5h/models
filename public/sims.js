// A card's hands-on simulation: the block render.mjs leaves hidden (it needs scripts) is shown and filled by
// public/sims/<id>.mjs. Everything stays on the page; nothing is fetched but the module itself.
for (const block of document.querySelectorAll('[data-sim]')) {
  const id = block.dataset.sim;
  const lang = document.documentElement.lang === 'en' ? 'en' : 'zh';
  import(`./sims/${id}.mjs`).then((sim) => {
    sim.mount(block.querySelector('[data-stage]'), lang);
    block.hidden = false;
  }).catch(() => { block.hidden = true; });
}
