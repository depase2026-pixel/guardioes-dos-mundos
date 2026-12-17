const progressStore = (() => {
  function valid(raw) {
    if (!raw) return null;
    let data;
    try { data = JSON.parse(raw); } catch { return null; }
    const record = value => value && typeof value === 'object' && !Array.isArray(value);
    const count = value => Number.isSafeInteger(value) && value >= 0;
    if (!record(data) || !['unlocked','best','relics','highScore','hero','easy','music','skin','volume'].some(key => key in data)) return null;
    if (['easy','music'].some(key => key in data && typeof data[key] !== 'boolean')) return null;
    if ('skin' in data && typeof data.skin !== 'string') return null;
    if ('unlocked' in data && (!count(data.unlocked) || data.unlocked < 1 || data.unlocked > 100)) return null;
    if ('best' in data && (!record(data.best) || !Object.values(data.best).every(item => record(item) && count(item.score) && count(item.stars)))) return null;
    if ('relics' in data && (!record(data.relics) || !Object.values(data.relics).every(value => typeof value === 'boolean'))) return null;
    if ('highScore' in data && !count(data.highScore)) return null;
    if ('volume' in data && (!Number.isFinite(data.volume) || data.volume < 0 || data.volume > 1)) return null;
    if ('hero' in data && !['raposa','mago'].includes(data.hero)) return null;
    return data;
  }
  function notify(text) {
    const notice = document.getElementById('notice');
    notice.hidden = false;
    notice.textContent = text;
    setTimeout(() => { if (notice.textContent === text) notice.hidden = true; }, 5000);
  }
  let slot = 1;
  try {
    const selected = Number(localStorage.getItem('guardioes:perfil'));
    if ([2,3].includes(selected)) slot = selected;
  } catch {}
  const slotKey = number => number === 1 ? 'cem-mundos:v1' : `cem-mundos:v1:perfil${number}`;
  const keyName = slotKey(slot);
  const panel = document.getElementById('saves');
  const output = document.getElementById('save-status');
  const fileInput = document.getElementById('save-file');
  const restore = document.getElementById('restore');
  let pending;
  function resetTransfer() {
    pending = null;
    restore.hidden = true;
    output.textContent = '';
    fileInput.value = '';
  }
  document.querySelector('dialog').addEventListener('close', () => {
    panel.open = false;
    resetTransfer();
  });
  function complete(raw) {
    const data = valid(raw);
    if (!data || !['unlocked','best','relics','highScore','hero','easy','music','skin','volume'].every(key => Object.hasOwn(data, key))) return null;
    const phase = label => /^(?:[1-9]\d?|100)$/.test(label);
    if (![...Object.keys(data.best), ...Object.keys(data.relics)].every(phase)) return null;
    if (!/^[a-z0-9_-]{1,40}$/i.test(data.skin) || ['constructor','__proto__'].includes(data.skin)) return null;
    if (!Object.values(data.best).every(item => Number.isSafeInteger(item.total) && item.total >= item.stars)) return null;
    return data;
  }
  document.getElementById('export').onclick = () => {
    resetTransfer();
    try {
      const raw = localStorage.getItem(keyName);
      if (!complete(raw)) {
        output.textContent = 'Ainda não há progresso completo para exportar.';
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      link.download = 'guardioes-progresso.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch { output.textContent = 'Não foi possível acessar o progresso.'; }
  };
  document.getElementById('import').onclick = () => { resetTransfer(); fileInput.click(); };
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const data = file.size <= 131072 && complete(await file.text());
      if (file !== fileInput.files[0]) return;
      if (!data) throw new Error();
      pending = JSON.stringify(data);
      output.textContent = `Fase liberada: ${data.unlocked}. Recorde: ${data.highScore}. Baixe o progresso atual antes de substituí-lo. O jogo será recarregado.`;
      restore.hidden = false;
    } catch {
      resetTransfer();
      output.textContent = 'Arquivo inválido ou maior que 128 KB. Nada foi alterado.';
    }
  };
  restore.onclick = () => {
    if (!pending || panel.hidden) return;
    try {
      const previous = localStorage.getItem(keyName);
      if (valid(previous)) localStorage.setItem(keyName + ':backup', previous);
      localStorage.setItem(keyName, pending);
      location.reload();
    } catch { output.textContent = 'Falha ao importar. Confira o espaço disponível no navegador.'; }
  };
  return {
    key: keyName,
    slot,
    preview(number) {
      try {
        const key = slotKey(number);
        return valid(localStorage.getItem(key)) || valid(localStorage.getItem(key + ':backup'));
      } catch { return null; }
    },
    switchTo(number) {
      if (![1,2,3].includes(number) || number === slot) return;
      try {
        localStorage.setItem('guardioes:perfil', String(number));
        location.reload();
      } catch { notify('Não foi possível trocar de perfil.'); }
    },
    load(key, current) {
      try {
        const raw = localStorage.getItem(key);
        const data = valid(raw);
        if (data) return data;
        const backup = valid(localStorage.getItem(key + ':backup'));
        if (backup) {
          notify('Progresso recuperado da cópia local.');
          try { localStorage.setItem(key, JSON.stringify(backup)); } catch {}
          return backup;
        }
        if (raw) notify('Progresso inválido. Nenhuma cópia disponível.');
      } catch { notify('Armazenamento indisponível. Progresso apenas nesta sessão.'); }
      return current;
    },
    write(key, data) {
      try {
        const raw = JSON.stringify(data);
        if (!valid(raw)) throw new Error('Dados inválidos');
        localStorage.setItem(key, raw);
        localStorage.setItem(key + ':backup', raw);
      } catch { notify('Não foi possível salvar o progresso ou sua cópia.'); }
    }
  };
})();

const mobilePad = (() => {
  const pad = document.getElementById('pad');
  const held = new Map();
  let state;
  let pause;
  let enabled = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  function sync() {
    const buttons = new Set(held.values());
    for (const button of pad.querySelectorAll('button')) {
      const active = buttons.has(button);
      button.classList.toggle('held',active);
      const key = button.dataset.key;
      if (['left','right','down','jump'].includes(key)) state[key] = active;
    }
  }
  function clear() {
    if (!state) return;
    held.clear();
    state.jumpPressed = state.attackPressed = false;
    sync();
  }
  pad.addEventListener('pointerdown', event => {
    const button = event.target.closest('button');
    if (!button || event.button !== 0) return;
    event.preventDefault();
    const key = button.dataset.key;
    if (key === 'pause') { clear(); pause(); return; }
    if (key === 'skill' || key === 'item') {
      window.cemMundos.scene.getScene('GameScene').usePower(key);
      return;
    }
    button.setPointerCapture(event.pointerId);
    held.set(event.pointerId,button);
    if (key === 'jump' || key === 'attack') state[key + 'Pressed'] = true;
    sync();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    pad.addEventListener(type, event => { if (held.delete(event.pointerId)) sync(); });
  }
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  return {
    get enabled() { return enabled; },
    set enabled(value) { enabled = value; },
    bind(input, onPause) { state = input; pause = onPause; },
    update(active) {
      const visible = enabled && active;
      if (pad.hidden === !visible) return;
      pad.hidden = !visible;
      clear();
    }
  };
})();
