// Chainstrike Soccer — original sound effects, all synthesised live with
// WebAudio oscillators and filtered noise. No audio files, no samples.
'use strict';

CS.Audio = (function () {
  var ctx = null;
  var muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted) return;
    var c = ensure(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, delay) {
    if (muted) return;
    var c = ensure(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq || 900; filter.Q.value = 0.8;
    var gain = c.createGain(); gain.gain.value = vol || 0.2;
    src.connect(filter); filter.connect(gain); gain.connect(c.destination);
    src.start(t0);
  }

  return {
    unlock: function () { ensure(); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    click:  function () { tone(660, 0.06, 'square', 0.06); },
    pass:   function () { tone(210, 0.09, 'sine', 0.16, 130); noise(0.05, 0.05, 1400); },
    kick:   function () { tone(150, 0.13, 'sine', 0.24, 60); noise(0.08, 0.12, 700); },
    shoot:  function () { tone(120, 0.2, 'sawtooth', 0.14, 45); noise(0.14, 0.16, 500); },
    tackle: function () { noise(0.1, 0.18, 350); tone(90, 0.1, 'square', 0.08, 55); },
    post:   function () { tone(1180, 0.35, 'sine', 0.2, 1150); },
    save:   function () { noise(0.12, 0.2, 1000); tone(300, 0.1, 'triangle', 0.12, 180); },
    whistle: function (long) {
      var n = long ? 3 : 1;
      for (var i = 0; i < n; i++) tone(2350, long ? 0.34 : 0.16, 'square', 0.07, 2250, i * 0.42);
    },
    chainArm: function () { tone(523, 0.1, 'triangle', 0.14); tone(659, 0.1, 'triangle', 0.14, null, 0.09); tone(784, 0.16, 'triangle', 0.16, null, 0.18); },
    chainBreak: function () { tone(392, 0.12, 'triangle', 0.1, 262); },
    goal: function (big) {
      noise(0.9, 0.22, 1100);
      tone(392, 0.14, 'square', 0.1);
      tone(523, 0.14, 'square', 0.1, null, 0.12);
      tone(659, 0.14, 'square', 0.1, null, 0.24);
      tone(784, big ? 0.5 : 0.3, 'square', 0.12, null, 0.36);
      if (big) { tone(1046, 0.55, 'square', 0.1, null, 0.52); noise(0.7, 0.16, 1500, 0.3); }
    },
    unlockAch: function () { tone(880, 0.1, 'sine', 0.12); tone(1318, 0.22, 'sine', 0.12, null, 0.1); }
  };
})();
