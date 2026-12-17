const jornada = (() => {
  const gold = '#ffda76';
  const cream = '#fff6dc';
  const mint = '#82efce';
  const dim = '#a5b1d2';
  const dark = 0x101730;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function text(scene, x, y, label, size, color = cream, width = 780) {
    const object = scene.add.text(x, y, label, {
      fontFamily: 'Trebuchet MS, sans-serif', fontSize: size + 'px', fontStyle: 'bold',
      color, stroke: '#10142a', strokeThickness: 3
    }).setOrigin(.5);
    if (object.width > width) object.setScale(width / object.width);
    return object;
  }
  function panel(scene, x, y, width, height, color = dark, border = 0x495383) {
    return scene.add.rectangle(x, y, width, height, color, .94).setStrokeStyle(2, border);
  }
  function button(scene, x, y, width, label, action) {
    const box = panel(scene, x, y, width, 40, 0x202d50, 0x8275a7).setInteractive({ useHandCursor: true });
    text(scene, x, y, label, 16, cream, width - 8);
    box.on('pointerover', () => box.setFillStyle(0x414577));
    box.on('pointerout', () => box.setFillStyle(0x202d50));
    box.on('pointerdown', action);
  }
  function medals(data) {
    const cleared = Object.keys(data.best).length;
    return [
      ['Primeiros passos', 'Conclua uma fase', cleared, 1],
      ['Explorador', 'Conclua 25 fases', cleared, 25],
      ['Caçador de relíquias', 'Colete 15 relíquias', Object.keys(data.relics).length, 15],
      ['Constelação', 'Pegue todas as estrelas em 5 fases', Object.values(data.best).filter(item => item.total > 0 && item.stars === item.total).length, 5],
      ['Fim dos gigantes', 'Derrote os cinco chefes', [20,40,60,80,100].filter(id => data.best[id]).length, 5],
      ['Guardião dos mundos', 'Conclua as 100 fases', cleared, 100],
      ['Aprendiz', 'Alcance o nível 2', evolucao.rank(data).level, 2],
      ['Mestre do tempo', 'Libere o relógio no nível 3', evolucao.rank(data).level, 3],
      ['Luz em dobro', 'Alcance o nível 5', evolucao.rank(data).level, 5]
    ];
  }
  function cover(scene, data) {
    scene.add.rectangle(400, 300, 800, 600, 0x120f38, .24);
    panel(scene, 550, 361, 356, 344, dark, 0x9672ac);
    const title = text(scene, 400, 88, 'OS GUARDIÕES', 59, gold).setStroke('#35174d', 9);
    text(scene, 400, 145, '◆   DOS MUNDOS   ◆', 33, cream).setStroke('#35174d', 6);
    const navigate = page => {
      if (!scene.menu.done) scene.scene.start('AtlasScene', { page });
    };
    button(scene, 104, 32, 180, `Perfil ${progressStore.slot}  ·  Trocar  [P]`, () => navigate('profiles'));
    scene.input.keyboard.on('keydown-P', () => navigate('profiles'));
    const rank = evolucao.rank(data);
    panel(scene, 188, 246, 278, 106);
    text(scene, 188, 215, `MUNDO ${Math.ceil(data.unlocked / 4)}  /  25    ·    NV. ${rank.level}`, 17, mint);
    const count = Object.keys(data.best).length;
    text(scene, 188, 242, `${count}/100 fases  ·  ${Object.keys(data.relics).length}/75 relíquias`, 16);
    scene.add.rectangle(73, 263, 230, 6, 0x374165).setOrigin(0,.5);
    if (rank.xp % 500) scene.add.rectangle(73, 263, .46 * (rank.xp % 500), 6, 0x74ecc8).setOrigin(0,.5);
    text(scene, 188, 282, `${rank.xp} / ${rank.level * 500} XP`, 14, dim);
    button(scene, 188, 330, 278, `Inventário · ${evolucao.equipment(data).name}    [I]`, () => navigate('inventory'));
    scene.input.keyboard.on('keydown-I', () => navigate('inventory'));
    const badges = medals(data);
    const earned = badges.filter(([, , value, goal]) => value >= goal).length;
    const open = () => {
      if (!scene.menu.done) scene.scene.start('AtlasScene', { page: 'medals' });
    };
    button(scene, 188, 378, 278, `★  Medalhas   ${earned}/${badges.length}    ·    C`, open);
    scene.input.keyboard.on('keydown-C', open);
    if (!reduced.matches) {
      const float = scene.tweens.add({ targets: title, y: 82, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const sparks = [];
      for (let index = 0; index < 22; index++) {
        const spark = scene.add.rectangle(14 + index * 137 % 770, 60 + index * 83 % 463, 3, 3, 0xffe298).setAngle(45);
        const motion = scene.tweens.add({ targets: spark, y: spark.y - 35, alpha: .05, duration: 1200 + index * 71, yoyo: true, repeat: -1 });
        sparks.push({spark,motion});
      }
      const mode = lite => {
        if (lite) float.pause(); else float.resume();
        for (const {spark,motion} of sparks) {
          spark.setVisible(!lite);
          if (lite) motion.pause(); else motion.resume();
        }
      };
      mode(video.lite);
      scene.game.events.on('visualMode', mode);
      scene.events.once('shutdown', () => scene.game.events.off('visualMode', mode));
    }
  }
  function atlas(Scene, levels, themes, store, sound, pad) {
    return class Atlas extends Scene {
      constructor() { super('AtlasScene'); }
      create(options) {
        this.profile = store.load();
        this.page = options?.page || 'map';
        this.world = Math.floor((this.profile.unlocked - 1) / 4);
        this.slot = -1;
        this.choice = this.profile.hero === 'mago' ? 1 : 0;
        this.leaving = false;
        this.add.rectangle(400, 300, 800, 600, 0x151b39);
        this.add.tileSprite(0, 0, 800, 600, 'far-floresta').setOrigin(0).setAlpha(.19);
        button(this, 78, 42, 114, '‹  Voltar', () => this.back());
        if (this.page === 'heroes') this.heroes();
        else if (this.page === 'medals') this.badges();
        else if (this.page === 'story') this.story();
        else if (this.page === 'profiles' || this.page === 'inventory') this.options();
        else this.map();
        const handled = new WeakSet();
        this.input.keyboard.on('keydown', event => {
          if (event.repeat || handled.has(event)) return;
          handled.add(event);
          const key = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',ArrowUp:'up',KeyW:'up',Enter:'confirm',Space:'confirm',Escape:'back',KeyL:'list'}[event.code];
          if (key) this.handle(key);
        });
      }
      go(name, data) {
        if (this.leaving) return;
        this.leaving = true;
        sound.play('select');
        this.scene.start(name, data);
      }
      back() {
        if (this.slot >= 0) { this.slot = -1; this.refresh(); }
        else this.go('MenuScene');
      }
      story() {
        text(this, 400, 48, 'O último fio de luz', 32, gold);
        this.add.tileSprite(0,93,800,232,'far-floresta').setOrigin(0).setTint(0x9892d5);
        this.add.circle(400,188,74,0xffcb68,.13);
        this.add.circle(400,188,54,0xffdb72,.24);
        const star = this.add.image(400,188,'power-double',0).setScale(3);
        if (!reduced.matches && !video.lite) this.tweens.add({targets:star,y:172,duration:1250,yoyo:true,repeat:-1});
        for (const [index, key] of ['hero','wizard'].entries()) {
          const sprite = this.add.sprite(232 + index * 336,315,key,0).setOrigin(.5,1).setScale(2.6).setFlipX(index === 1);
          if (!reduced.matches && !video.lite) sprite.play(`${key}-idle`);
        }
        text(this,400,363,'Na noite em que as pontes entre os 25 mundos se apagaram,',20);
        text(this,400,395,'a Raposa encontrou um fio de luz preso à cauda.',20);
        text(this,400,427,'O Mago reconheceu o caminho: cada relíquia guardava uma faísca.',20);
        text(this,400,469,'Reúna as faíscas. Acenda as pontes. Traga os mundos de volta.',19,mint);
        button(this,400,539,310,'Começar aventura    ›    Enter', () => this.go('GameScene',{level:1}));
      }
      options() {
        const profiles = this.page === 'profiles';
        const rank = evolucao.rank(this.profile);
        const equipped = evolucao.equipment(this.profile);
        this.choice = profiles ? progressStore.slot - 1 : evolucao.items.indexOf(equipped);
        text(this,400,46,profiles ? 'Escolha seu perfil' : 'Inventário do guardião',30,gold);
        text(this,400,102,profiles ? 'Cada perfil tem seu próprio progresso. Trocar recarrega o jogo.' : `Nível ${rank.level}   ·   ${rank.xp} XP   ·   Próximo nível: ${rank.level * 500} XP`,18,mint);
        this.cards = (profiles ? [1,2,3] : evolucao.items).map((entry,index) => {
          const row = 183 + index * (profiles ? 111 : 88);
          const card = panel(this,400,row,660,76).setInteractive({ useHandCursor:true });
          if (profiles) {
            const profile = progressStore.preview(entry);
            text(this,172,row,`Perfil ${entry}`,22,gold);
            text(this,405,row,profile ? `Fase ${profile.unlocked || 1} · ${profile.hero === 'mago' ? 'Mago' : 'Raposa'}` : 'Nova jornada',19);
            text(this,637,row,entry === progressStore.slot ? 'Atual' : 'Abrir  ›',17,mint);
          } else {
            this.add.image(123,row,`power-${entry.key}`,0).setScale(1.6);
            text(this,176,row-13,entry.name,21,gold).setOrigin(0,.5);
            text(this,176,row+13,entry.detail,16,dim).setOrigin(0,.5);
            text(this,633,row,entry === equipped ? 'Equipado' : entry.level > rank.level ? `Nível ${entry.level}` : 'Equipar',18,mint);
          }
          card.on('pointermove', () => { if (this.choice !== index) { this.choice = index; this.highlight(); } });
          card.on('pointerdown', () => this.pick(index));
          return card;
        });
        this.highlight();
        this.help = text(this,400,528,profiles ? '↑ ↓ para escolher · Enter para abrir · Esc para voltar' : 'Equipe um item. Pressione B para usá-lo uma vez por fase.',17);
        if (!profiles) text(this,400,560,'+100 XP por fase inédita   ·   +2 por estrela no recorde   ·   +25 por relíquia',15,dim);
      }
      pick(index) {
        if (this.page === 'profiles') {
          if (index + 1 === progressStore.slot) return this.back();
          return progressStore.switchTo(index + 1);
        }
        const item = evolucao.items[index];
        if (evolucao.rank(this.profile).level < item.level) return this.help.setText(`Alcance o nível ${item.level} para liberar ${item.name}.`);
        this.profile.equipped = item.key;
        store.write();
        this.back();
      }
      heroes() {
        text(this, 400, 44, 'Escolha seu guardião', 30, gold);
        text(this, 400, 103, 'Os dois compartilham o progresso da aventura.', 18, dim);
        this.cards = ['hero', 'wizard'].map((key, index) => {
          const center = 235 + index * 330;
          const card = panel(this, center, 316, 290, 340, index ? 0x352457 : 0x203e50).setInteractive({useHandCursor:true});
          this.add.ellipse(center, 364, 160, 20, 0x060b24, .55);
          const hero = this.add.sprite(center, 365, key, 0).setScale(3).setOrigin(.5,1);
          if (!reduced.matches && !video.lite) hero.play(`${key}-idle`);
          text(this, center, 190, index ? 'Mago' : 'Raposa', 30, index ? '#e1c4ff' : gold);
          text(this, center, 395, index ? 'V · Barreira por até 10 s' : 'V · Ataque de fogo por 8 s', 17, gold);
          text(this, center, 446, index === this.choice ? 'Em uso' : 'Selecionar', 20, mint);
          card.on('pointermove', () => { if (this.choice !== index) { this.choice = index; this.highlight(); } });
          card.on('pointerdown', () => this.select(index));
          return card;
        });
        this.highlight();
        text(this, 400, 547, 'Toque no guardião ou use ← → e Enter', 18);
      }
      highlight() { this.cards.forEach((card, index) => card.setStrokeStyle(index === this.choice ? 4 : 2, index === this.choice ? 0xffda76 : 0x606d91)); }
      select(index) {
        this.profile.hero = index ? 'mago' : 'raposa';
        store.write();
        this.go('MenuScene');
      }
      badges() {
        text(this, 400, 42, 'Medalhas da jornada', 30, gold);
        medals(this.profile).forEach(([title, detail, count, goal], index) => {
          const row = 164 + 165 * Math.floor(index / 3);
          const center = 144 + 256 * (index % 3);
          const earned = count >= goal;
          panel(this, center, row, 236, 147, earned ? 0x273c51 : dark, earned ? 0xe9b967 : 0x425074);
          text(this, center, row-44, earned ? '★' : '☆', 32, earned ? gold : dim);
          text(this, center, row-9, title, 20, earned ? gold : cream, 218);
          text(this, center, row+18, detail, 15, dim, 218);
          text(this, center, row+48, `${Math.min(count, goal)} / ${goal}`, 18, earned ? mint : dim);
        });
      }
      point(index) {
        const row = Math.floor(index / 5);
        return [65 + (row % 2 ? 4 - index % 5 : index % 5) * 88, 138 + row * 87];
      }
      map() {
        text(this, 400, 42, 'Mapa dos mundos', 31, gold);
        button(this, 700, 42, 154, 'Lista de fases · L', () => this.go('LevelSelectScene'));
        panel(this, 240, 312, 440, 448);
        this.landscape = this.add.tileSprite(240,312,436,444,'far-floresta').setAlpha(.32);
        panel(this, 625, 312, 304, 448);
        const route = this.add.graphics();
        for (let index = 1; index < 25; index++) {
          const [startX,startY] = this.point(index - 1);
          const [endX,endY] = this.point(index);
          route.lineStyle(6,index * 4 < this.profile.unlocked ? 0xf6c765 : 0x445072).lineBetween(startX,startY,endX,endY);
        }
        this.nodes = Array.from({length:25}, (_, index) => {
          const [posX,posY] = this.point(index);
          const unlocked = index * 4 < this.profile.unlocked;
          const theme = themes[levels[index * 4].theme];
          const color = unlocked ? parseInt(theme.ground.pal.top.slice(1),16) : 0x243052;
          const node = this.add.circle(posX,posY,28,color).setInteractive({useHandCursor:true});
          node.setStrokeStyle(2,unlocked ? 0xf2ce88 : 0x4c597e);
          text(this,posX,posY,String(index + 1),22,unlocked ? cream : dim);
          if (this.profile.best[index * 4 + 4]) text(this,posX+19,posY-19,'★',18,gold);
          node.on('pointerdown', () => { this.world = index; this.slot = -1; this.refresh(); });
          return node;
        });
        this.ring = this.add.circle(0,0,34).setStrokeStyle(3,0x8affdf);
        this.heading = text(this,625,120,'',17,mint);
        this.theme = text(this,625,157,'',24,gold);
        this.rows = Array.from({length:4}, (_, index) => {
          const row = 222 + 74 * index;
          const box = panel(this,625,row,276,62).setInteractive({useHandCursor:true});
          box.on('pointerdown', () => this.play(index));
          return {box, title:text(this,625,row-10,'',18), status:text(this,625,row+12,'',14)};
        });
        this.summary = text(this,625,503,'',16,mint);
        this.help = text(this,400,568,'',17,cream);
        this.refresh();
      }
      refresh() {
        const start = this.world * 4;
        const texture = `far-${levels[start].theme}`;
        this.landscape.setTexture(this.textures.exists(texture) ? texture : 'far-floresta');
        this.ring.setPosition(...this.point(this.world));
        this.heading.setText(`MUNDO ${this.world + 1}   /   25`);
        this.theme.setText(themes[levels[start].theme].name).setScale(1);
        this.theme.setScale(Math.min(1,276 / this.theme.width));
        this.rows.forEach(({box,title,status}, index) => {
          const level = levels[start + index];
          const result = this.profile.best[level.id];
          const open = level.id <= this.profile.unlocked;
          box.setFillStyle(open ? 0x283a5e : 0x192342).setStrokeStyle(2,this.slot === index ? 0xffda76 : 0x46557a);
          title.setText(`${level.id} · ${level.name}`).setColor(open ? cream : dim);
          title.setScale(Math.min(1,260 / title.width));
          status.setText(!open ? 'Bloqueada' : result ? `★ ${result.stars}/${result.total}   ·   ${result.score} pts` : level.boss ? 'Chefe do mundo' : 'Jogar  ›').setColor(open ? mint : dim);
        });
        this.summary.setText(`Relíquias  ${store.worldRelics(this.world + 1)} / 3`);
        this.help.setText(this.slot < 0 ? 'Escolha um mundo e toque em uma fase   ·   Setas e Enter' : '↑ ↓  Escolher fase     Enter  Jogar     Esc  Voltar ao mapa');
      }
      play(index) {
        const level = this.world * 4 + index + 1;
        if (level <= this.profile.unlocked) this.go('GameScene', { level });
        else this.help.setText(`Fase bloqueada. Conclua a fase ${level - 1} para liberar.`);
      }
      handle(key) {
        if (this.leaving) return;
        if (key === 'back') return this.back();
        if (this.page === 'story' && key === 'confirm') return this.go('GameScene',{ level:1 });
        if (this.page === 'profiles' || this.page === 'inventory') {
          if (key === 'confirm') return this.pick(this.choice);
          if (key === 'up' || key === 'down') {
            this.choice = (this.choice + (key === 'up' ? -1 : 1) + this.cards.length) % this.cards.length;
            this.highlight();
          }
          return;
        }
        if (this.page === 'heroes') {
          if (key === 'confirm') return this.select(this.choice);
          if (key === 'left' || key === 'right') { this.choice = 1 - this.choice; this.highlight(); }
          return;
        }
        if (this.page !== 'map') return;
        if (key === 'list') return this.go('LevelSelectScene');
        if (key === 'confirm') {
          if (this.slot !== -1) return this.play(this.slot);
          this.slot = Math.max(0,Math.min(3,this.profile.unlocked - 1 - this.world * 4));
        } else if (this.slot >= 0) {
          if (key === 'left') this.slot = -1;
          else this.slot = (this.slot + (key === 'up' ? 3 : 1)) % 4;
        } else {
          const row = Math.floor(this.world / 5);
          const column = this.world % 5;
          if (key === 'up' && row > 0) this.world -= 1 + 2 * column;
          if (key === 'down' && row < 4) this.world += 9 - 2 * column;
          if (key === 'left' || key === 'right') {
            const step = (key === 'right' ? 1 : -1) * (row % 2 ? -1 : 1);
            if (column + step >= 0 && column + step < 5) this.world += step;
          }
        }
        this.refresh();
        sound.play('move');
      }
      update() {
        const input = pad();
        for (const key of ['back','confirm','left','right','up','down']) if (input[key]) { this.handle(key); break; }
      }
    };
  }
  return { atlas, cover };
})();
