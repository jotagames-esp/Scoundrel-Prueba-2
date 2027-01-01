(function (global) {
  'use strict';
  function renderCard(card, onClick) {
    const suit = global.ScoundrelData.SUITS[card.suit];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'card';
    el.innerHTML =
      '<div class="card-corner" style="color:' + suit.colorHex + '"><span>' + card.rank + '</span><span>' + suit.symbol + '</span></div>' +
      '<div class="card-art">' + global.ScoundrelArt.getIllustrationSvg(card.artKey, card.suit) + '</div>' +
      '<div class="card-name">' + card.name + '</div>' +
      '<div class="card-corner bottom" style="color:' + suit.colorHex + '"><span>' + card.rank + '</span><span>' + suit.symbol + '</span></div>';
    el.addEventListener('click', () => onClick(card));
    return el;
  }
  global.ScoundrelUI = { renderCard };
})(window);
