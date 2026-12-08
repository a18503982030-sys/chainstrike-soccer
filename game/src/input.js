// Chainstrike Soccer — keyboard + mouse input. The shipped sets (also
// printed on the in-game help strips):
//   Solo / Player 1: move WASD or Arrows, sprint Shift,
//     pass SPACE or F, shoot K or G, tackle L or H.
//   Player 2 (Duel): move Arrows, sprint Comma,
//     pass ".", shoot "/", tackle "'". (P1 uses WASD + F/G/H there.)
//   Mouse (solo / P1): click = pass to the pointer, right-click = shoot
//     at the pointer. P / Esc pauses, M mutes, Q quits a paused match.
'use strict';

CS.Input = (function () {
  var keys = {};
  var pressed = {}; // edge-triggered, cleared each frame by main loop
  var mouse = { x: CS.W / 2, y: CS.H / 2, down: false, clicked: false, rightClicked: false };

  function onKeyDown(e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(e.key) !== -1) e.preventDefault();
    CS.Audio.unlock();
  }
  function onKeyUp(e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys[k] = false;
  }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () { keys = {}; });
    canvas.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (CS.W / r.width);
      mouse.y = (e.clientY - r.top) * (CS.H / r.height);
    });
    canvas.addEventListener('mousedown', function (e) {
      CS.Audio.unlock();
      if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
      if (e.button === 2) { mouse.rightClicked = true; }
    });
    window.addEventListener('mouseup', function (e) { if (e.button === 0) mouse.down = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function axis(p) {
    // p: 1 = WASD (or arrows in solo), 2 = arrows only
    var x = 0, y = 0;
    if (p === 2) {
      if (keys['ArrowLeft']) x -= 1;
      if (keys['ArrowRight']) x += 1;
      if (keys['ArrowUp']) y -= 1;
      if (keys['ArrowDown']) y += 1;
    } else {
      if (keys['a']) x -= 1;
      if (keys['d']) x += 1;
      if (keys['w']) y -= 1;
      if (keys['s']) y += 1;
    }
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x: x, y: y };
  }

  // In solo modes the arrow keys also drive player 1.
  function axisSolo() {
    var a = axis(1), b = axis(2);
    var x = a.x + b.x, y = a.y + b.y;
    var len = Math.sqrt(x * x + y * y);
    if (len > 1) { x /= len; y /= len; }
    return { x: x, y: y };
  }

  return {
    attach: attach,
    axis: axis,
    axisSolo: axisSolo,
    mouse: mouse,
    down: function (k) { return !!keys[k]; },
    hit: function (k) { return !!pressed[k]; },
    endFrame: function () { pressed = {}; mouse.clicked = false; mouse.rightClicked = false; },
    anyHit: function () { for (var k in pressed) if (pressed[k]) return true; return false; }
  };
})();
