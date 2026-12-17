const aventura = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const warnings = { charge: 'Investida!', slam: 'Impacto!', fan: 'Rajada!', summon: 'Reforços!' };

  function patrol(enemy) {
    const { sprite, cfg, scene } = enemy;
    const player = scene.player;
    const delta = player.sprite.x - sprite.x;
    const nearby = player.state === 'alive' && Math.abs(delta) < (enemy.chasing ? 190 : 135)
      && Math.abs(player.sprite.y - sprite.y) < (enemy.chasing ? 56 : 28)
      && player.sprite.x >= cfg.minX && player.sprite.x <= cfg.maxX;
    enemy.chasing = nearby;
    if (nearby && Math.abs(delta) > 10) enemy.dir = Math.sign(delta);
    const body = sprite.body;
    if (enemy.dir < 0 && (sprite.x <= cfg.minX || body.blocked.left)) enemy.dir = 1;
    else if (enemy.dir > 0 && (sprite.x >= cfg.maxX || body.blocked.right)) enemy.dir = -1;
    body.setVelocityX(enemy.dir * enemy.speed * scene.enemySlow * (nearby ? 1.15 : 1));
    sprite.setFlipX(enemy.dir < 0);
  }

  function fly(enemy, delta) {
    const { sprite, scene, cfg } = enemy;
    const target = scene.player.sprite;
    const distance = target.x - sprite.x;
    const tracking = scene.player.state === 'alive' && Math.abs(distance) < (enemy.tracking ? 170 : 120)
      && Math.abs(target.y - 24 - cfg.y) < 90 && target.x >= cfg.minX && target.x <= cfg.maxX;
    enemy.tracking = tracking;
    if (tracking && Math.abs(distance) > 24) enemy.dir = Math.sign(distance);
    if (sprite.x <= cfg.minX) enemy.dir = 1;
    else if (sprite.x >= cfg.maxX) enemy.dir = -1;
    enemy.phase += delta * 2.2;
    const offset = tracking ? Math.max(-30, Math.min(30, target.y - 24 - cfg.y)) : 0;
    const correction = Math.max(-36, Math.min(36, (offset - (enemy.offsetY || 0)) * 4));
    enemy.offsetY = (enemy.offsetY || 0) + correction * delta;
    const vertical = Math.cos(enemy.phase) * 62 + correction;
    sprite.body.setVelocity(enemy.dir * enemy.speed * scene.enemySlow, vertical * scene.enemySlow);
    sprite.setFlipX(enemy.dir < 0);
  }

  function warn(boss) {
    const { scene, sprite, arena } = boss;
    if (!boss.warning) {
      boss.warning = scene.add.text(0, 0, '', {
        font: 'bold 19px sans-serif', color: '#ffe69c', stroke: '#180d2c', strokeThickness: 5
      }).setOrigin(.5, 1).setDepth(42);
    }
    const center = scene.cameras.main.scrollX + 400;
    const position = Math.min(center + 300, Math.max(center - 300, sprite.x));
    boss.warning.setText(warnings[boss.next]).setPosition(position, arena.y - 136).setVisible(true);
  }

  function glow(scene, item, color) {
    if (reduced.matches || video.lite) return;
    const key = 'aura-poder';
    if (!scene.textures.exists(key)) {
      const texture = scene.textures.createCanvas(key, 96, 96);
      const context = texture.context;
      const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
      gradient.addColorStop(0, '#ffffff00');
      gradient.addColorStop(.58, '#ffffff66');
      gradient.addColorStop(.63, '#ffffffff');
      gradient.addColorStop(1, '#ffffff00');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 96, 96);
      texture.refresh();
    }
    const ring = scene.add.image(item.x, item.y, key).setTint(color).setDepth(17).setScale(.35);
    scene.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 430, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
  }

  function takeoff(player) {
    if (!reduced.matches && !video.lite) player.squash(.88, 1.13, 165);
  }
  function outside(sprite, camera, cache) {
    const margin = 200 + sprite.displayWidth;
    if (sprite.x >= camera.scrollX - margin && sprite.x <= camera.scrollX + 800 + margin) return false;
    const entry = cache.get(sprite);
    if (entry) entry.group.visible = false;
    return true;
  }
  return { patrol, fly, warn, glow, takeoff, outside };
})();
