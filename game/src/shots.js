// Chainstrike Soccer — deterministic screenshot scenes.
// Open the game with ?shot=cover / ?shot=play / ?shot=cup / ?shot=end and the
// scene below is staged by hand (positions, score, clock, banner) and drawn
// once through the normal renderer, so every screenshot is a real render of
// the game's own code, identical on every load.
'use strict';

CS.Shots = (function () {
  function place(m, list) {
    // list: [playerIndex, x, y, face] — players are home 0..4 then away 5..9.
    for (var i = 0; i < list.length; i++) {
      var p = m.players[list[i][0]];
      p.x = list[i][1]; p.y = list[i][2]; p.face = list[i][3];
      p.vx = 0; p.vy = 0;
    }
  }

  function baseMatch(app, homeIdx, awayDef, mode, label) {
    var m = CS.Engine.newMatch({
      home: CS.SQUADS[homeIdx], away: awayDef, mode: mode,
      duration: 180, humanAway: false, seed: 5
    });
    app.match = m;
    app.matchLabel = label;
    app.modeIdx = mode === 'cup' ? 1 : 0;
    m.freeze = 0;
    return m;
  }

  function setup(app, name, seed) {
    var P = CS.PITCH, cy = CS.goalY();
    if (name === 'play') {
      var m1 = baseMatch(app, 0, CS.RIVALS[2], 'quick', 'QUICK MATCH');
      m1.time = 74; m1.teams[0].score = 2; m1.teams[1].score = 1;
      m1.chain[0] = 4; m1.armed[0] = true; m1.chain[1] = 2;
      m1.stats[0].passes = 9; m1.stats[1].passes = 6;
      place(m1, [
        [0, P.x + 40, cy, 0], [1, 330, 250, 0.4], [2, 330, 500, -0.4], [3, 560, 380, 0.1], [4, 700, 330, 0],
        [5, P.x + P.w - 40, cy, Math.PI], [6, 950, 260, 2.6], [7, 960, 500, -2.6], [8, 830, 420, 3.0], [9, 880, 300, 2.8]
      ]);
      var owner = m1.players[4];
      m1.ball.owner = owner; m1.ball.lastTouch = 0;
      m1.ball.x = owner.x + 20; m1.ball.y = owner.y;
      m1.active[0] = 4;
      app.screen = 'play';
      return;
    }
    if (name === 'cup') {
      var m2 = baseMatch(app, 3, CS.RIVALS[5], 'cup', 'CUP · FINAL');
      app.cupRound = 2;
      m2.time = 178; m2.teams[0].score = 3; m2.teams[1].score = 3;
      m2.goldenGoal = true; m2.duration = 225;
      m2.chain[0] = 3; m2.chain[1] = 4; m2.armed[1] = true;
      CS.Engine.setBanner(m2, 'GOLDEN GOAL', 'Level in the Cup Final — the next goal lifts the Chain Cup', 'arm');
      m2.bannerT = 2.0;
      place(m2, [
        [0, P.x + 40, cy, 0], [1, 300, 230, 0.3], [2, 310, 520, -0.3], [3, 520, 300, 0.2], [4, 640, 430, -0.2],
        [5, P.x + P.w - 40, cy, Math.PI], [6, 980, 240, 2.7], [7, 970, 510, -2.7], [8, 760, 360, 3.1], [9, 690, 260, 2.9]
      ]);
      var o2 = m2.players[8];
      m2.ball.owner = o2; m2.ball.lastTouch = 1;
      m2.ball.x = o2.x - 20; m2.ball.y = o2.y;
      app.screen = 'play';
      return;
    }
    if (name === 'end') {
      var m3 = baseMatch(app, 0, CS.RIVALS[5], 'cup', 'CUP · FINAL');
      app.cupRound = 2;
      m3.time = 180; m3.teams[0].score = 5; m3.teams[1].score = 3;
      m3.stats[0] = { shots: 11, onTarget: 7, passes: 17, possession: 96, chainGoals: 1, goals: 5 };
      m3.stats[1] = { shots: 8, onTarget: 5, passes: 12, possession: 74, chainGoals: 0, goals: 3 };
      m3.over = true; m3.winner = 0;
      place(m3, [
        [0, P.x + 40, cy, 0], [1, 380, 260, 0], [2, 380, 490, 0], [3, 600, 371, 0], [4, 760, 330, 0],
        [5, P.x + P.w - 40, cy, Math.PI], [6, 900, 260, Math.PI], [7, 900, 490, Math.PI], [8, 700, 420, Math.PI], [9, 820, 300, Math.PI]
      ]);
      m3.ball.owner = m3.players[3]; m3.ball.lastTouch = 0;
      m3.ball.x = m3.players[3].x + 20; m3.ball.y = m3.players[3].y;
      app.justUnlocked = [CS.ACHIEVEMENTS[1], CS.ACHIEVEMENTS[6]];
      app.screen = 'end';
      return;
    }
    // Default: cover — late in a quick match, the chain has just been converted.
    var m = baseMatch(app, 0, CS.RIVALS[5], 'quick', 'QUICK MATCH');
    m.time = 161; m.teams[0].score = 4; m.teams[1].score = 3;
    m.chain[1] = 2;
    m.stats[0].passes = 13; m.stats[1].passes = 9;
    m.stats[0].chainGoals = 1; m.stats[0].goals = 4; m.stats[1].goals = 3;
    CS.Engine.setBanner(m, 'CHAIN GOAL! +2', 'Ember Foxes strung four passes together — that goal counts DOUBLE', 'goal');
    m.bannerT = 2.0; // staged mid-pop so the still frame shows the full panel
    place(m, [
      [0, P.x + 40, cy, 0], [1, 420, 240, 0.5], [2, 400, 510, -0.5], [3, 760, 300, 0.3], [4, 1010, 360, 0],
      [5, P.x + P.w - 18, cy + 30, Math.PI], [6, 900, 220, 2.4], [7, 920, 540, -2.4], [8, 700, 450, 2.9], [9, 1080, 250, 2.6]
    ]);
    m.ball.owner = null;
    m.ball.x = P.x + P.w + 8; m.ball.y = cy - 12;
    m.ball.vx = 0; m.ball.vy = 0;
    m.ball.shotTeam = 0; m.ball.shotArmed = true;
    m.lastScorer = 0;
    for (var i = 0; i < 22; i++) {
      m.particles.push({ x: m.ball.x, y: m.ball.y, vx: Math.cos(i * 2.4) * (60 + (i % 5) * 34),
                         vy: Math.sin(i * 2.4) * (60 + (i % 4) * 30) - 30,
                         life: 0.9, max: 0.9, col: i % 3 ? '#ffd94a' : '#ffffff', r: 2 + (i % 3) });
    }
    app.screen = 'play';
  }

  return { setup: setup };
})();
