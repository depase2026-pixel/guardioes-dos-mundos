class AdaptiveResolution {
  constructor(density) {
    this.limit = Math.min(2, Math.max(1, density));
    this.scale = this.limit;
    this.reset();
  }
  reset() {
    this.low = 0;
    this.high = 0;
  }
  sample(fps) {
    this.low = fps < 40 ? this.low + 1 : 0;
    this.high = fps >= 56 ? this.high + 1 : 0;
    if (this.low < 3 && this.high < 10) return false;
    const previous = this.scale;
    this.scale = Math.max(1, Math.min(this.limit, previous + (this.low >= 3 ? -.5 : .25)));
    this.reset();
    return previous !== this.scale;
  }
}

const video = (() => {
  const dialog = document.querySelector('dialog');
  const form = dialog.querySelector('form');
  const stats = document.querySelector('#metrics');
  const notice = document.querySelector('#notice');
  const host = document.querySelector('#view3d');
  const weather = document.querySelector('#clima');
  let currentLevel;
  const key = 'guardioes:video:v1';
  const options = new URLSearchParams(location.search);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  let quality = options.get('renderer') === 'canvas' ? 'canvas' : saved.quality;
  if (!['auto', 'canvas', 'eco', 'high'].includes(quality)) quality = 'auto';
  let diagnostics = saved.stats === true;
  let lite = saved.lite === true;
  weather.style.display = lite ? 'none' : '';
  if (typeof saved.touch === 'boolean') mobilePad.enabled = saved.touch;
  let game, factory, view, context, menu, timer;
  let unavailable = false;
  let drawing = false;
  let frozen = false;
  window.addEventListener('resize', () => frozen = false);
  let frames = 0;
  let since = performance.now();
  let adaptive = new AdaptiveResolution(devicePixelRatio || 1);
  let sampling = false;
  document.addEventListener('visibilitychange', () => {
    sampling = false;
    adaptive.reset();
    since = performance.now();
    frames = 0;
  });

  function ratio() {
    if (quality === 'high') return 2;
    return quality === 'eco' ? 1 : adaptive.scale;
  }

  function showCanvas() {
    const scene = game.scene.getScene('GameScene');
    if (scene?.__p3d && scene.cameras.main) {
      scene.cameras.main.setViewport(0, 0, 800, 600);
      scene.__p3d = false;
    }
    host.style.opacity = '0';
    drawing = false;
    frozen = false;
  }

  function fallback(error) {
    unavailable = true;
    showCanvas();
    if (error) console.warn('Visualização 3D indisponível:', error);
    notice.textContent = 'WebGL indisponível. Continuando em 2D.';
    notice.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => notice.hidden = true, 4000);
  }

  function update() {
    mobilePad.update(game.scene.isActive('GameScene'));
    const paused = game.scene.isPaused('GameScene');
    const running = game.scene.isActive('GameScene') || paused;
    const level = running ? game.scene.getScene('GameScene').def : null;
    if (level !== currentLevel) {
      currentLevel = level;
      weather.hidden = !level;
      if (level) {
        weather.dataset.mundo = level.theme;
        weather.dataset.periodo = level.variant;
      }
    }
    if (paused !== weather.hasAttribute('data-pausa')) weather.toggleAttribute('data-pausa', paused);
    if (!running || quality === 'canvas' || unavailable) {
      if (drawing) showCanvas();
      return;
    }
    if (!paused) frozen = false;
    if (frozen) return;
    try {
      if (!view) {
        const canvas = document.createElement('canvas');
        context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
        if (!context) return fallback();
        canvas.addEventListener('webglcontextlost', () => fallback());
        view = factory();
      }
      view.update();
      drawing = host.style.opacity === '1';
    } catch (error) { fallback(error); }
  }

  function render() {
    if (drawing && !frozen) {
      try {
        view.render();
        frozen = game.scene.isPaused('GameScene');
      } catch (error) { fallback(error); }
    }
    const active = drawing && !frozen && quality === 'auto' && !document.hidden;
    if (active !== sampling) {
      sampling = active;
      adaptive.reset();
      since = performance.now();
      frames = 0;
    }
    if (!diagnostics && !sampling) return;
    const now = performance.now();
    frames++;
    if (now - since < 750) return;
    const fps = Math.round(1000 * frames / (now - since));
    if (sampling && adaptive.sample(fps)) {
      try { view.renderer.setPixelRatio(ratio()); } catch (error) { fallback(error); }
    }
    if (diagnostics) {
      const calls = drawing && !frozen ? view.renderer.info.render.calls : 0;
      const mode = drawing ? `2,5D ${ratio().toLocaleString('pt-BR')}×` : '2D';
      stats.textContent = `${mode} · ${fps} FPS · ${calls} chamadas 3D`;
      stats.hidden = false;
    }
    frames = 0;
    since = now;
  }

  function save() {
    stats.hidden = true;
    frames = 0;
    since = performance.now();
    try { localStorage.setItem(key, JSON.stringify({ quality, lite, stats: diagnostics, touch: mobilePad.enabled })); } catch {}
  }

  form.addEventListener('submit', () => {
    frozen = false;
    if (quality !== form.elements.quality.value) adaptive = new AdaptiveResolution(devicePixelRatio || 1);
    quality = form.elements.quality.value;
    diagnostics = form.elements.stats.checked;
    lite = form.elements.lite.checked;
    weather.style.display = lite ? 'none' : '';
    game.events.emit('visualMode', lite);
    mobilePad.enabled = form.elements.touch.checked;
    save();
    if (quality === 'canvas') showCanvas();
    else if (unavailable) fallback();
    else if (view) {
      try { view.renderer.setPixelRatio(ratio()); } catch (error) { fallback(error); }
    }
  });
  dialog.addEventListener('close', () => {
    menu.done = false;
    since = performance.now();
    frames = 0;
  });
  window.addEventListener('keydown', event => {
    if (dialog.open) {
      event.stopImmediatePropagation();
      return;
    }
    if (event.key === 'F3') {
      event.preventDefault();
      if (!event.repeat) { diagnostics = !diagnostics; save(); }
    }
  }, true);
  return {
    get lite() { return lite; },
    get view() { return drawing ? view : null; },
    get context() { return context; },
    ratio,
    connect(engine, createView) {
      game = engine;
      factory = createView;
      game.events.on('poststep', update);
      game.events.on('postrender', render);
    },
    open(activeMenu) {
      menu = activeMenu;
      document.getElementById('saves').hidden = !game.scene.isActive('MenuScene');
      form.elements.quality.value = quality;
      form.elements.stats.checked = diagnostics;
      form.elements.lite.checked = lite;
      form.elements.touch.checked = mobilePad.enabled;
      dialog.showModal();
    }
  };
})();
