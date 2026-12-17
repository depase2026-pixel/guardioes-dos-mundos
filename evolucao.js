const evolucao = (() => {
  const items = [
    { key: 'magnet', name: 'Ímã', level: 1, detail: 'Atrai estrelas próximas' },
    { key: 'wings', name: 'Asas', level: 2, detail: 'Permite um salto extra no ar' },
    { key: 'clock', name: 'Relógio', level: 3, detail: 'Desacelera os inimigos' },
    { key: 'double', name: 'Estrela dupla', level: 5, detail: 'Dobra os pontos ganhos' }
  ];
  function rank(data) {
    const xp = Object.values(data.best).reduce((sum, result) => sum + 100 + result.stars * 2, 0)
      + Object.values(data.relics).filter(Boolean).length * 25;
    return { xp, level: 1 + Math.floor(xp / 500) };
  }
  function equipment(data) {
    const { level } = rank(data);
    return items.find(item => item.key === data.equipped && item.level <= level) || items[0];
  }
  const skillButton = document.querySelector('[data-key=skill]');
  const itemButton = document.querySelector('[data-key=item]');
  function start(scene, data, events) {
    const wizard = data.hero === 'mago';
    const ability = wizard ? 'bubble' : 'fire';
    const skill = wizard ? 'Barreira' : 'Chama';
    const item = equipment(data);
    const cooldown = Math.max(15, 25 - Math.floor((rank(data).level - 1) / 2));
    let readyAt = 0;
    let spent = false;
    let previous = -1;
    scene.usePower = kind => {
      if (!scene.scene.isActive() || scene.finished || scene.over || scene.player.state !== 'alive') return;
      const special = kind === 'skill';
      const key = special ? ability : item.key;
      if (scene.power.has(key) || (special ? scene.time.now < readyAt : spent)) return;
      if (special) readyAt = scene.time.now + cooldown * 1000;
      else spent = true;
      scene.power.activate(key);
      if (special) scene.power.left[key] = wizard ? 10 : 8;
      aventura.glow(scene, scene.player.sprite, special ? wizard ? 0x92dfff : 0xffac54 : 0x80ffce);
      events.emit('toast', special ? wizard ? 'Barreira arcana!' : 'Chama da Raposa!' : item.name);
      previous = -1;
    };
    scene.input.keyboard.on('keydown-V', event => { if (!event.repeat) scene.usePower('skill'); });
    scene.input.keyboard.on('keydown-B', event => { if (!event.repeat) scene.usePower('item'); });
    scene.powerStatus = label => {
      const remaining = Math.max(0, Math.ceil((readyAt - scene.time.now) / 1000));
      if (previous === remaining) return;
      previous = remaining;
      skillButton.disabled = remaining > 0;
      itemButton.disabled = spent;
      label.setText(`V · ${skill}${remaining ? ` ${remaining}s` : ''}    B · ${spent ? 'Usado' : item.name}`);
    };
  }
  function bossIntro(boss, style) {
    const scene = boss.scene;
    const label = scene.add.text(400, 168, `◆  ${boss.def.name}  ◆`, style(32, '#ffdc84'))
      .setOrigin(.5).setScrollFactor(0).setDepth(100);
    scene.tweens.add({ targets: label, alpha: 0, delay: 950, duration: 400, onComplete: () => label.destroy() });
  }
  return { items, rank, equipment, start, bossIntro };
})();
