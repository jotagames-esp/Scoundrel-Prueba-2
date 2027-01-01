(function (global) {
  'use strict';
  const KS = 'scoundrel_save_v1', KT = 'scoundrel_stats_v1';
  const DEF = { played: 0, won: 0, lost: 0, bestScore: null, bestRooms: 0 };
  const rd = (k, f) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch (e) { return f; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  global.ScoundrelStorage = {
    loadGame: () => rd(KS, null),
    saveGame: (s) => wr(KS, s),
    clearGame: () => { try { localStorage.removeItem(KS); } catch (e) {} },
    loadStats: () => Object.assign({}, DEF, rd(KT, {})),
    recordGameResult: (s) => {
      const st = Object.assign({}, DEF, rd(KT, {}));
      st.played += 1;
      if (s.status === 'won') st.won += 1; else st.lost += 1;
      if (st.bestScore === null || s.score > st.bestScore) st.bestScore = s.score;
      if (s.roomsCleared > st.bestRooms) st.bestRooms = s.roomsCleared;
      wr(KT, st);
      return st;
    }
  };
})(window);
