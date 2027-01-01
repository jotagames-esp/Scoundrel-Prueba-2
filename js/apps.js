(function () {
  'use strict';
  let state = null;
  let pendingMonster = null;
  const qs = (s) => document.querySelector(s);
  const qsa = (s) => document.querySelectorAll(s);

  function showScreen(id) {
    qsa('.screen').forEach((s) => s.classList.remove('active'));
    qs('#screen-' + id).classList.add('active');
    if (id === 'stats') {
      const st = ScoundrelStorage.loadStats();
      qs('#stats-content').innerHTML =
        '<div class="stat-row"><span>Partidas jugadas</span><strong>' + st.played + '</strong></div>' +
        '<div class="stat-row"><span>Victorias</span><strong>' + st.won + '</strong></div>' +
        '<div class="stat-row"><span>Derrotas</span><strong>' + st.lost + '</strong></div>' +
        '<div class="stat-row"><span>Mejor puntuación</span><strong>' + (st.bestScore ?? '-') + '</strong></div>' +
        '<div class="stat-row"><span>Récord habitaciones</span><strong>' + st.bestRooms + '</strong></div>';
    }
    if (id === 'menu') {
      const sv = ScoundrelStorage.loadGame();
      qs('#btn-continue').disabled = !(sv && sv.status === 'playing');
    }
  }

  function closeCombatModal() {
    pendingMonster = null;
    qs('#combat-modal').hidden = true;
  }

  function resolveCard(card, useWeapon) {
    const res = ScoundrelEngine.playCard(state, card.id, useWeapon, ScoundrelData.getCardById);
    if (!res.ok) {
      qs('#game-log').textContent = res.message;
      return;
    }
    if (res.event === 'won' || res.event === 'lost') {
      ScoundrelStorage.recordGameResult(state);
      ScoundrelStorage.clearGame();
    } else {
      ScoundrelStorage.saveGame(state);
    }
    renderGame();
  }

  function openCombatModal(card) {
    pendingMonster = card;
    const info = ScoundrelEngine.getWeaponCombatInfo(state, card.value);
    const wCard = state.weapon ? ScoundrelData.getCardById(state.weapon.id) : null;

    qs('#combat-title').textContent = `${card.name} (${card.value})`;
    qs('#combat-summary').textContent = `Vida actual: ${state.hp}/${state.maxHp} • Daño desarmado: ${card.value}`;

    const btnWeapon = qs('#combat-use-weapon');
    btnWeapon.disabled = !info.allowed;
    qs('#combat-weapon-label').textContent = wCard ? `Combatir con ${wCard.name} (${state.weapon.value})` : 'Combatir con arma';
    qs('#combat-weapon-reason').textContent = info.reason;

    const btnBare = qs('#combat-barehand');
    btnBare.disabled = false;
    qs('#combat-barehand-label').textContent = 'Combatir sin arma';
    qs('#combat-barehand-reason').textContent = state.weapon
      ? `Recibes ${card.value} de daño. El arma se mantiene equipada.`
      : `Recibes ${card.value} de daño (desarmado).`;

    qs('#combat-modal').hidden = false;
  }

  function renderGame() {
    if (!state) return;
    qs('#hud-hp').textContent = state.hp + '/' + state.maxHp;
    qs('#hud-deck').textContent = state.deck.length;
    qs('#hud-room').textContent = state.roomNumber;
    qs('#hud-resolved').textContent = state.cardsResolvedInRoom + '/3';

    if (state.weapon) {
      const wc = ScoundrelData.getCardById(state.weapon.id);
      const last = state.weapon.lastDefeated === null ? 'Ninguno' : state.weapon.lastDefeated;
      qs('#weapon-status').textContent = 'Arma: ' + wc.name + ' (' + state.weapon.value + ') • Último derrotado: ' + last;
    } else {
      qs('#weapon-status').textContent = 'Sin arma equipada';
    }

    qs('#btn-flee').disabled = !ScoundrelEngine.canFlee(state);
    qs('#game-log').textContent = state.log[0] || '';

    const grid = qs('#room-grid');
    grid.innerHTML = '';
    state.room.forEach((cid) => {
      const card = ScoundrelData.getCardById(cid);
      grid.appendChild(ScoundrelUI.renderCard(card, (c) => {
        if (state.status !== 'playing') return;
        if (c.type === 'monster') openCombatModal(c);
        else resolveCard(c, false);
      }));
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    qs('#btn-new').addEventListener('click', () => {
      state = ScoundrelEngine.createNewGame(ScoundrelData.CARD_CATALOG);
      ScoundrelStorage.saveGame(state);
      closeCombatModal();
      showScreen('game');
      renderGame();
    });
    qs('#btn-continue').addEventListener('click', () => {
      const sv = ScoundrelStorage.loadGame();
      if (sv) { state = sv; closeCombatModal(); showScreen('game'); renderGame(); }
    });
    qs('#btn-flee').addEventListener('click', () => {
      if (!state) return;
      ScoundrelEngine.fleeRoom(state);
      ScoundrelStorage.saveGame(state);
      renderGame();
    });
    qs('#combat-cancel').addEventListener('click', closeCombatModal);
    qs('#combat-use-weapon').addEventListener('click', () => {
      if (!pendingMonster) return;
      const card = pendingMonster;
      closeCombatModal();
      resolveCard(card, true);
    });
    qs('#combat-barehand').addEventListener('click', () => {
      if (!pendingMonster) return;
      const card = pendingMonster;
      closeCombatModal();
      resolveCard(card, false);
    });
    qsa('[data-nav]').forEach((b) => b.addEventListener('click', () => {
      closeCombatModal();
      showScreen(b.dataset.nav);
    }));
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    showScreen('menu');
  });
})();
