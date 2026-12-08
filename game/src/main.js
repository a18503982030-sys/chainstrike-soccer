// Chainstrike Soccer — entry point: app state, menus, the match loop,
// achievement bookkeeping and sound triggers. Everything else lives in
// config / audio / input / engine / render / shots.
'use strict';

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');

  var store = {
    load: function () {
      try { return JSON.parse(window.localStorage.getItem('chainstrike-achievements-v1') || '{}'); }
      catch (e) { return {}; }
    },
    save: function (v) {
      try { window.localStorage.setItem('chainstrike-achievements-v1', JSON.stringify(v)); } catch (e) {}
    }
  };

  var app = {
    screen: 'menu',           // menu | setup | play | pause | end
    menuIdx: 0, modeIdx: 0,
    squadIdx: 0, squad2Idx: 1, rivalIdx: 1, durIdx: 1,
    setupStage: 0, cupRound: 0,
    match: null, matchLabel: '',
    achievements: store.load(),
    unlockedCount: 0,
    justUnlocked: [],
    pausedFrom: null
  };
  function recount() {
    app.unlockedCount = 0;
    for (var i = 0; i < CS.ACHIEVEMENTS.length; i++) if (app.achievements[CS.ACHIEVEMENTS[i].id]) app.unlockedCount++;
  }
  recount();

  function unlock(id) {
    if (app.achievements[id]) return;
    app.achievements[id] = true;
    store.save(app.achievements);
    recount();
    for (var i = 0; i < CS.ACHIEVEMENTS.length; i++)
      if (CS.ACHIEVEMENTS[i].id === id) app.justUnlocked.push(CS.ACHIEVEMENTS[i]);
    CS.Audio.unlockAch();
  }

  function announce(s) { if (statusEl) statusEl.textContent = s; }

  // ---- Match setup -------------------------------------------------------------
  function startMatch() {
    var home = CS.SQUADS[app.squadIdx];
    var away, label;
    if (app.modeIdx === 2) {
      away = CS.SQUADS[app.squad2Idx];
      label = '2P DUEL';
    } else if (app.modeIdx === 1) {
      var tie = CS.CUP_DRAW[app.cupRound];
      away = CS.RIVALS[tie.rival];
      label = 'CUP · ' + tie.round;
    } else {
      away = CS.RIVALS[app.rivalIdx];
      label = 'QUICK MATCH';
    }
    app.match = CS.Engine.newMatch({
      home: home, away: away,
      mode: app.modeIdx === 1 ? 'cup' : 'quick',
      cupRound: app.cupRound,
      duration: app.modeIdx === 1 ? 180 : CS.DURATIONS[app.durIdx],
      humanAway: app.modeIdx === 2,
      seed: (Date.now() % 100000) + 11
    });
    app.matchLabel = label;
    app.justUnlocked = [];
    app.screen = 'play';
    CS.Audio.whistle(false);
    announce(label + ': ' + home.name + ' versus ' + away.name + '. Kick off.');
  }

  function finishMatchChecks() {
    var m = app.match;
    if (app.modeIdx === 2) return; // achievements are for solo and cup play
    var won = m.winner === 0;
    if (m.stats[0].goals >= 3) unlock('hattrick');
    if (m.stats[0].passes >= 12) unlock('machine');
    if (won && m.teams[1].score === 0) unlock('wall');
    if (won && m.trailed2 && m.trailed2[0]) unlock('comeback');
    if (won && app.modeIdx === 1 && app.cupRound === 2) unlock('champion');
    if (won && m.teams[1].def.id === 'breakers') unlock('giant');
  }

  // ---- Per-frame controls ---------------------------------------------------------
  function buildControls() {
    var I = CS.Input, mouse = I.mouse;
    var p1 = {
      axis: I.axis(1),
      sprint: I.down('Shift'),
      passHit: I.hit(' ') || I.hit('f'),
      shootHit: I.hit('k') || I.hit('g'),
      tackleHit: I.hit('l') || I.hit('h'),
      aim: null
    };
    if (mouse.clicked) { p1.passHit = true; p1.aim = { x: mouse.x, y: mouse.y }; }
    if (mouse.rightClicked) { p1.shootHit = true; p1.aim = { x: mouse.x, y: mouse.y }; }
    if (app.modeIdx !== 2) {
      var solo = I.axisSolo();
      p1.axis = solo;
    }
    var p2 = null;
    if (app.modeIdx === 2 && app.match && app.match.humanAway) {
      p2 = {
        axis: I.axis(2),
        sprint: I.down(','),
        passHit: I.hit('.'),
        shootHit: I.hit('/'),
        tackleHit: I.hit("'"),
        aim: null
      };
    }
    return [p1, p2];
  }

  function consumeEvents() {
    var m = app.match, ev = m.events;
    m.events = [];
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e === 'pass') CS.Audio.pass();
      else if (e === 'shoot') CS.Audio.shoot();
      else if (e === 'tackleWin') CS.Audio.tackle();
      else if (e === 'tackleMiss') CS.Audio.tackle();
      else if (e === 'save') CS.Audio.save();
      else if (e === 'post') CS.Audio.post();
      else if (e === 'arm') CS.Audio.chainArm();
      else if (e === 'chainBreak') CS.Audio.chainBreak();
      else if (e === 'whistleShort') CS.Audio.whistle(false);
      else if (e === 'goal' || e === 'chainGoal') {
        CS.Audio.goal(e === 'chainGoal');
        CS.Audio.whistle(false);
        if (app.modeIdx !== 2 && m.lastScorer === 0) {
          unlock('first');
          if (e === 'chainGoal') unlock('chain');
          if (m.duration - m.time <= 15 && !m.goldenGoal) unlock('lastgasp');
          if (m.lastShotDist && m.lastShotDist > 380) unlock('sniper');
        }
        announce(m.teams[0].name + ' ' + m.teams[0].score + ', ' + m.teams[1].name + ' ' + m.teams[1].score);
      }
      else if (e === 'fulltime') {
        CS.Audio.whistle(true);
        finishMatchChecks();
        app.screen = 'end';
        announce('Full time. ' + m.teams[0].name + ' ' + m.teams[0].score + ', ' + m.teams[1].name + ' ' + m.teams[1].score + '.');
      }
    }
  }

  // ---- Menu input -------------------------------------------------------------------
  function menuInput() {
    var I = CS.Input;
    if (I.hit('ArrowLeft') || I.hit('a')) { app.menuIdx = (app.menuIdx + CS.MODES.length - 1) % CS.MODES.length; CS.Audio.click(); }
    if (I.hit('ArrowRight') || I.hit('d')) { app.menuIdx = (app.menuIdx + 1) % CS.MODES.length; CS.Audio.click(); }
    if (I.hit('1')) app.menuIdx = 0;
    if (I.hit('2')) app.menuIdx = 1;
    if (I.hit('3')) app.menuIdx = 2;
    if (I.hit('Enter')) { app.modeIdx = app.menuIdx; app.setupStage = 0; app.cupRound = 0; app.screen = 'setup'; CS.Audio.click(); }
    if (I.mouse.clicked) {
      for (var i = 0; i < CS.MODES.length; i++) {
        var x = 196 + i * 308;
        if (I.mouse.x >= x && I.mouse.x <= x + 280 && I.mouse.y >= 286 && I.mouse.y <= 404) {
          app.menuIdx = i; app.modeIdx = i; app.setupStage = 0; app.cupRound = 0; app.screen = 'setup'; CS.Audio.click();
        }
      }
    }
  }

  function setupInput() {
    var I = CS.Input;
    if (I.hit('Escape')) {
      if (app.setupStage === 1) app.setupStage = 0; else app.screen = 'menu';
      return;
    }
    if (app.setupStage === 0) {
      if (I.hit('ArrowLeft') || I.hit('a')) { app.squadIdx = (app.squadIdx + 3) % 4; CS.Audio.click(); }
      if (I.hit('ArrowRight') || I.hit('d')) { app.squadIdx = (app.squadIdx + 1) % 4; CS.Audio.click(); }
      if (I.mouse.clicked) {
        for (var i = 0; i < 4; i++) {
          var x = 96 + i * 278;
          if (I.mouse.x >= x && I.mouse.x <= x + 254 && I.mouse.y >= 138 && I.mouse.y <= 334) { app.squadIdx = i; CS.Audio.click(); }
        }
      }
      if (I.hit('Enter')) { app.setupStage = 1; CS.Audio.click(); }
      return;
    }
    // Stage 1: rival / second squad / cup confirm.
    if (app.modeIdx === 0) {
      if (I.hit('ArrowLeft') || I.hit('a')) app.rivalIdx = (app.rivalIdx + 5) % 6;
      if (I.hit('ArrowRight') || I.hit('d')) app.rivalIdx = (app.rivalIdx + 1) % 6;
      if (I.hit('ArrowUp') || I.hit('w')) app.rivalIdx = (app.rivalIdx + 3) % 6;
      if (I.hit('ArrowDown') || I.hit('s')) app.rivalIdx = (app.rivalIdx + 3) % 6;
      if (I.hit('q')) app.durIdx = (app.durIdx + 2) % 3;
      if (I.hit('e')) app.durIdx = (app.durIdx + 1) % 3;
      if (I.mouse.clicked) {
        for (var j = 0; j < 6; j++) {
          var rx = 196 + (j % 3) * 308, ry = 408 + Math.floor(j / 3) * 74;
          if (I.mouse.x >= rx && I.mouse.x <= rx + 280 && I.mouse.y >= ry && I.mouse.y <= ry + 62) app.rivalIdx = j;
        }
      }
    } else if (app.modeIdx === 2) {
      if (I.hit('ArrowLeft')) app.squad2Idx = (app.squad2Idx + 3) % 4;
      if (I.hit('ArrowRight')) app.squad2Idx = (app.squad2Idx + 1) % 4;
      if (I.mouse.clicked) {
        for (var k = 0; k < 4; k++) {
          var sx = 96 + k * 278;
          if (I.mouse.x >= sx && I.mouse.x <= sx + 254 && I.mouse.y >= 408 && I.mouse.y <= 492) app.squad2Idx = k;
        }
      }
    }
    if (I.hit('Enter')) startMatch();
  }

  function endInput() {
    var I = CS.Input;
    if (I.hit('Escape')) { app.screen = 'menu'; app.cupRound = 0; return; }
    if (I.hit('Enter') || I.hit('r')) {
      var m = app.match;
      if (app.modeIdx === 1) {
        if (m.winner === 0 && app.cupRound < 2) { app.cupRound++; app.setupStage = 1; app.screen = 'setup'; }
        else if (m.winner === 0) { app.cupRound = 0; app.screen = 'menu'; }
        else { app.cupRound = 0; app.screen = 'menu'; }
      } else {
        startMatch();
      }
    }
  }

  // ---- Main loop ----------------------------------------------------------------------
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.033, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    if (CS.Input.hit('m')) { var muted = CS.Audio.toggleMute(); announce(muted ? 'Sound off' : 'Sound on'); }

    if (app.screen === 'menu') menuInput();
    else if (app.screen === 'setup') setupInput();
    else if (app.screen === 'end') endInput();
    else if (app.screen === 'pause') {
      if (CS.Input.hit('p') || CS.Input.hit('Escape')) app.screen = 'play';
      if (CS.Input.hit('q')) { app.screen = 'menu'; app.match = null; }
    } else if (app.screen === 'play') {
      if (CS.Input.hit('p') || CS.Input.hit('Escape')) app.screen = 'pause';
      else {
        CS.Engine.update(app.match, dt, buildControls());
        consumeEvents();
        if (app.match.over && app.screen === 'play') app.screen = 'end';
      }
    }

    CS.Render.draw(ctx, app);
    CS.Input.endFrame();
    window.requestAnimationFrame(frame);
  }

  CS.Input.attach(canvas);

  // Screenshot scenes (?shot=cover etc.) render one deterministic frame.
  var params = new URLSearchParams(window.location.search);
  if (params.get('shot')) {
    CS.Shots.setup(app, params.get('shot'), Number(params.get('seed') || 1));
    CS.Render.draw(ctx, app);
    window.requestAnimationFrame(function () { CS.Render.draw(ctx, app); });
    announce('Chainstrike Soccer screenshot scene: ' + params.get('shot'));
    return;
  }

  window.requestAnimationFrame(frame);
})();
