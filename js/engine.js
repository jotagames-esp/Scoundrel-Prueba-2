(function (global) {
  'use strict';
  const MAX_HP = 20;

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function dealRoom(state) {
    while (state.room.length < 4 && state.deck.length > 0) {
      state.room.push(state.deck.shift());
    }
    state.cardsResolvedInRoom = 0;
    state.usedPotionInRoom = false;
  }

  function createNewGame(catalog, shuffledDeckIds) {
    const deck = Array.isArray(shuffledDeckIds)
      ? shuffledDeckIds.slice()
      : shuffle(catalog.map((c) => c.id));
    const state = {
      status: 'playing', hp: MAX_HP, maxHp: MAX_HP, deck, room: [], discard: [],
      weapon: null, roomNumber: 1, cardsResolvedInRoom: 0, usedPotionInRoom: false,
      fledLastRoom: false, lastCardPlayed: null, roomsCleared: 0, monstersDefeated: 0,
      score: 0, log: ['Entras en la primera habitación de la mazmorra.']
    };
    dealRoom(state);
    return state;
  }

  function canFlee(state) {
    return state.status === 'playing' && !state.fledLastRoom && state.cardsResolvedInRoom === 0 && state.room.length === 4;
  }

  function fleeRoom(state) {
    if (!canFlee(state)) return { ok: false, message: 'No puedes huir ahora.' };
    while (state.room.length > 0) state.deck.push(state.room.shift());
    state.fledLastRoom = true;
    state.roomNumber += 1;
    state.log.unshift('Huiste de la habitación. Las 4 cartas vuelven al fondo del mazo.');
    dealRoom(state);
    return { ok: true, message: 'Huiste de la habitación.' };
  }

  function getWeaponCombatInfo(state, monsterValue) {
    if (!state.weapon) {
      return { allowed: false, reason: 'No tienes ningún arma equipada.', damage: monsterValue };
    }
    if (state.weapon.lastDefeated !== null && monsterValue > state.weapon.lastDefeated) {
      return {
        allowed: false,
        reason: `Requiere monstruo ≤ ${state.weapon.lastDefeated} (último derrotado con este arma).`,
        damage: monsterValue
      };
    }
    const dmg = Math.max(0, monsterValue - state.weapon.value);
    return { allowed: true, reason: `Daño reducido: ${dmg} (arma ${state.weapon.value}).`, damage: dmg };
  }

  function canUseWeaponOn(state, monsterValue) {
    return getWeaponCombatInfo(state, monsterValue).allowed;
  }

  function calculateScore(state, getCardById) {
    if (state.status === 'lost') {
      let remaining = 0;
      state.deck.concat(state.room).forEach((id) => {
        const c = getCardById(id);
        if (c && c.type === 'monster') remaining += c.value;
      });
      return -remaining;
    }
    if (state.status === 'won') {
      let s = state.hp;
      if (state.hp === MAX_HP && state.lastCardPlayed && state.lastCardPlayed.type === 'potion') s += state.lastCardPlayed.value;
      return s;
    }
    return 0;
  }

  function playCard(state, cardId, useWeaponFlag, getCardById) {
    if (state.status !== 'playing') return { ok: false, message: 'La partida ya ha terminado.' };
    const idx = state.room.indexOf(cardId);
    if (idx === -1) return { ok: false, message: 'Esa carta no está en la habitación.' };
    const card = getCardById(cardId);
    if (!card) return { ok: false, message: 'Carta no válida.' };
    if (card.type === 'monster' && useWeaponFlag && !canUseWeaponOn(state, card.value)) {
      return { ok: false, message: 'No puedes usar el arma contra este monstruo por el orden descendente.' };
    }

    state.room.splice(idx, 1);
    state.cardsResolvedInRoom += 1;
    state.fledLastRoom = false;
    state.lastCardPlayed = card;
    let msg = '';

    if (card.type === 'potion') {
      if (state.usedPotionInRoom) {
        msg = `Descartaste ${card.name}: ya usaste una curación en esta habitación.`;
      } else {
        const before = state.hp;
        state.hp = Math.min(MAX_HP, state.hp + card.value);
        state.usedPotionInRoom = true;
        msg = `Usaste ${card.name} y recuperaste +${state.hp - before} PV.`;
      }
      state.discard.push(card.id);
    } else if (card.type === 'weapon') {
      if (state.weapon) state.discard.push(state.weapon.id);
      state.weapon = { id: card.id, value: card.value, lastDefeated: null, defeatedList: [] };
      msg = `Equipaste ${card.name} (fuerza ${card.value}). Secuencia reiniciada.`;
    } else {
      const weaponUsed = Boolean(useWeaponFlag);
      let dmg = card.value;
      if (weaponUsed) {
        dmg = Math.max(0, card.value - state.weapon.value);
        state.weapon.lastDefeated = card.value;
        state.weapon.defeatedList.push(card.id);
        msg = `Derrotaste a ${card.name} con tu arma. Recibes ${dmg} de daño.`;
      } else {
        msg = `Combatiste sin arma contra ${card.name}. Recibes ${dmg} de daño (arma intacta).`;
      }
      state.hp = Math.max(0, state.hp - dmg);
      state.monstersDefeated += 1;
      state.discard.push(card.id);
    }

    state.log.unshift(msg);
    if (state.log.length > 30) state.log.pop();

    if (state.hp <= 0) {
      state.status = 'lost';
      state.score = calculateScore(state, getCardById);
      state.log.unshift(`Has caído en la mazmorra. Puntuación final: ${state.score}.`);
      return { ok: true, message: msg, event: 'lost' };
    }
    if (state.deck.length === 0 && state.room.length === 0) {
      state.status = 'won';
      state.score = calculateScore(state, getCardById);
      state.log.unshift(`¡Has superado la mazmorra! Puntuación final: ${state.score}.`);
      return { ok: true, message: msg, event: 'won' };
    }
    if (state.room.length === 1 && state.deck.length > 0) {
      state.roomsCleared += 1;
      state.roomNumber += 1;
      dealRoom(state);
      state.log.unshift(`Avanzas a la habitación ${state.roomNumber}.`);
    }
    return { ok: true, message: msg, event: 'ok' };
  }

  global.ScoundrelEngine = {
    MAX_HP, createNewGame, canFlee, fleeRoom, getWeaponCombatInfo, canUseWeaponOn, playCard, calculateScore
  };
})(window);
