(function () {
  'use strict';
  var section = document.getElementById('papers');
  if (!section) return;
  var cards = Array.from(section.querySelectorAll('.paper'));
  if (!cards.length) return;
  var current = null;
  var queued = false;

  function select(card) {
    if (card === current) return;
    section.classList.toggle('has-focused-paper', Boolean(card));
    cards.forEach(function (item) {
      item.classList.toggle('is-focused', item === card);
    });
    current = card;
  }

  function update() {
    queued = false;
    var focused = document.activeElement;
    var keyboardCard = cards.find(function (card) {
      return focused && focused.matches(':focus-visible') && card.contains(focused);
    });
    if (keyboardCard) {
      select(keyboardCard);
      return;
    }
    var height = window.innerHeight;
    var scrollRoot = document.scrollingElement || document.documentElement;
    var maxScroll = scrollRoot.scrollHeight - scrollRoot.clientHeight;
    var last = cards[cards.length - 1];
    var lastRect = last.getBoundingClientRect();
    if (maxScroll > 0 && scrollRoot.scrollTop >= maxScroll - 2 &&
        lastRect.bottom > 80 && lastRect.top < height) {
      select(last);
      return;
    }
    var anchor = Math.max(120, height * 0.48);
    var nearest = null;
    var distance = Infinity;
    cards.forEach(function (card) {
      var rect = card.getBoundingClientRect();
      if (rect.bottom <= 80 || rect.top >= height) return;
      var delta = Math.abs((rect.top + rect.bottom) / 2 - anchor);
      if (delta < distance) {
        nearest = card;
        distance = delta;
      }
    });
    select(nearest);
  }

  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  section.addEventListener('focusin', schedule);
  section.addEventListener('focusout', schedule);
  section.querySelectorAll('img').forEach(function (image) {
    image.addEventListener('load', schedule);
    image.addEventListener('error', schedule);
  });
  update();
})();
