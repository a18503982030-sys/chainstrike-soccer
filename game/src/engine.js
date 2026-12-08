// Chainstrike Soccer — match engine: players, ball, physics, AI, and the
// chain rule. Pure simulation: it never draws and never reads the DOM, so
// the same code drives live play and the deterministic screenshot scenes.
'use strict';

CS.Engine = (function () {
  var FORM = [
    { role: 'GK',  fx: 0.045, fy: 0.50, num: 1 },
    { role: 'DEF', fx: 0.24,  fy: 0.30, num: 4 },
    { role: 'DEF', fx: 0.24,  fy: 0.70, num: 5 },
    { role: 'MID', fx: 0.46,  fy: 0.50, num: 8 },
    { role: 'FWD', fx: 0.68,  fy: 0.50, num: 9 }
  ];

  function teamFactors(t) {
    if (typeof t.ai === 'number') { // a rival: fields come straight from config
      return { spd: t.spd, passErr: (1 - t.ai) * 0.14, shotErr: Math.max(0.015, (1.05 - t.sho) * 0.42),
               shotPow: t.sho, brain: t.ai, press: t.press };
    }
    return { spd: 0.90 + t.spd * 0.045, passErr: (5 - t.pas) * 0.028, shotErr: (5 - t.sho) * 0.042,
             shotPow: 0.88 + t.sho * 0.055, brain: 0.62, press: 0.5 };
  }

  function makePlayers(teamIdx, dir) {
    var P = CS.PITCH, out = [];
    for (var i = 0; i < FORM.length; i++) {
      var f = FORM[i];
      var hx = dir > 0 ? P.x + f.fx * P.w : P.x + (1 - f.fx) * P.w;
      var hy = P.y + f.fy * P.h;
      out.push({
        team: teamIdx, role: f.role, num: f.num, homeX: hx, homeY: hy,
        x: hx, y: hy, vx: 0, vy: 0, face: dir > 0 ? 0 : Math.PI,
        stamina: 1, tackleCd: 0, kickCd: 0, stagger: 0, think: Math.random() * 0.2,
        tx: hx, ty: hy, wantShoot: 0, wantPass: 0
      });
    }
    return out;
  }

  function newMatch(opts) {
    var home = opts.home, away = opts.away;
    var m = {
      mode: opts.mode || 'quick',
      cupRound: opts.cupRound || 0,
      duration: opts.duration || 180,
      humanAway: !!opts.humanAway,
      teams: [
        { def: home, name: home.name, short: home.short, dir: 1, f: teamFactors(home), score: 0 },
        { def: away, name: away.name, short: away.short, dir: -1, f: teamFactors(away), score: 0 }
      ],
      players: [], ball: null,
      time: 0, over: false, winner: -1, goldenGoal: false, ot: 0,
      chain: [0, 0], armed: [false, false],
      active: [4, 4], // index into each team's five: the human-driven player
      freeze: CS.KICKOFF_FREEZE, banner: null, bannerT: 0,
      kickoffTeam: 0, events: [], particles: [],
      stats: [
        { shots: 0, onTarget: 0, passes: 0, possession: 0, chainGoals: 0, goals: 0 },
        { shots: 0, onTarget: 0, passes: 0, possession: 0, chainGoals: 0, goals: 0 }
      ],
      trailed2: [false, false], lastScorer: -1, lastShotDist: 0,
      msg: 'KICK OFF', rng: CS.makeRng(opts.seed || 7)
    };
    m.players = makePlayers(0, 1).concat(makePlayers(1, -1));
    m.ball = { x: CS.PITCH.x + CS.PITCH.w / 2, y: CS.goalY(), vx: 0, vy: 0,
               owner: null, lastTouch: -1, passTeam: -1, passer: null,
               shotTeam: -1, shotArmed: false, loose: 0 };
    resetKickoff(m, 0);
    return m;
  }

  function teamPlayers(m, t) {
    var out = [];
    for (var i = 0; i < m.players.length; i++) if (m.players[i].team === t) out.push(m.players[i]);
    return out;
  }

  function resetKickoff(m, concedingTeam) {
    for (var i = 0; i < m.players.length; i++) {
      var p = m.players[i];
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stagger = 0; p.tackleCd = 0;
      p.face = m.teams[p.team].dir > 0 ? 0 : Math.PI;
    }
    var b = m.ball;
    b.x = CS.PITCH.x + CS.PITCH.w / 2; b.y = CS.goalY();
    b.vx = 0; b.vy = 0; b.shotTeam = -1; b.shotArmed = false; b.passTeam = -1; b.passer = null;
    var mid = teamPlayers(m, concedingTeam)[3];
    b.owner = mid; b.lastTouch = concedingTeam;
    mid.x = b.x - m.teams[concedingTeam].dir * 16; mid.y = b.y;
    m.freeze = CS.KICKOFF_FREEZE;
    m.active[0] = 3; m.active[1] = 3;
  }

  function setBanner(m, text, sub, kind) {
    m.banner = { text: text, sub: sub || '', kind: kind || 'info' };
    m.bannerT = CS.BANNER_TIME;
  }

  function breakChain(m, t, silent) {
    if (m.chain[t] > 0 || m.armed[t]) {
      if (m.armed[t] && !silent) { setBanner(m, m.teams[t].short + ' CHAIN BROKEN', 'The armed double goal is gone', 'break'); m.events.push('chainBreak'); }
      m.chain[t] = 0; m.armed[t] = false;
    }
  }

  function completePass(m, receiver) {
    var b = m.ball, t = receiver.team;
    if (b.passTeam === t && b.passer && b.passer !== receiver) {
      m.stats[t].passes++;
      if (!m.armed[t]) {
        m.chain[t]++;
        if (m.chain[t] >= CS.CHAIN_NEED) {
          m.armed[t] = true;
          setBanner(m, m.teams[t].short + ' ARMED!', 'Four straight passes — the next ' + m.teams[t].short + ' goal counts DOUBLE', 'arm');
          m.events.push('arm');
        }
      }
    }
    b.passTeam = -1; b.passer = null;
  }

  function gainPossession(m, p) {
    var b = m.ball;
    if (b.owner === p) return;
    var prevTeam = b.lastTouch;
    if (b.passTeam !== -1 && b.passTeam !== p.team) breakChain(m, b.passTeam, false); // interception
    if (prevTeam !== -1 && prevTeam !== p.team && b.shotTeam === -1 && b.passTeam === -1) breakChain(m, prevTeam, false);
    b.owner = p; b.lastTouch = p.team; b.vx = 0; b.vy = 0; b.loose = 0;
    if (b.shotTeam !== -1 && b.shotTeam !== p.team) { m.events.push('save'); b.shotTeam = -1; b.shotArmed = false; }
    completePass(m, p);
    b.shotTeam = -1; b.shotArmed = false;
  }

  function kickBall(m, p, angle, speed, isShot) {
    var b = m.ball, t = p.team;
    b.owner = null; b.loose = 0.25;
    b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
    b.x = p.x + Math.cos(angle) * (CS.PLAYER_R + CS.BALL_R + 2);
    b.y = p.y + Math.sin(angle) * (CS.PLAYER_R + CS.BALL_R + 2);
    b.lastTouch = t; p.kickCd = 0.25;
    if (isShot) {
      b.shotTeam = t; b.shotArmed = m.armed[t]; b.passTeam = -1; b.passer = null;
      b.shotFromX = p.x; b.shotFromY = p.y;
      m.stats[t].shots++;
      var goalX = t === 0 ? CS.PITCH.x + CS.PITCH.w : CS.PITCH.x;
      if (Math.abs(b.y - CS.goalY()) < CS.GOAL_H / 2 + 26) m.stats[t].onTarget++;
      if (m.armed[t]) { m.armed[t] = false; m.chain[t] = 0; }
      m.events.push('shoot');
    } else {
      b.passTeam = t; b.passer = p; b.shotTeam = -1; b.shotArmed = false;
      m.events.push('pass');
    }
  }

  function doPass(m, p, targetPoint) {
    var mates = teamPlayers(m, p.team), best = null, bestScore = -1e9, i, q;
    for (i = 0; i < mates.length; i++) {
      q = mates[i]; if (q === p || q.role === 'GK') continue;
      var d = CS.dist(p.x, p.y, q.x, q.y);
      var score;
      if (targetPoint) score = -CS.dist(q.x, q.y, targetPoint.x, targetPoint.y) - d * 0.15;
      else {
        var fwd = (q.x - p.x) * m.teams[p.team].dir;
        score = fwd * 1.4 - Math.abs(q.y - p.y) * 0.4 - d * 0.25;
      }
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return;
    var lead = 0.22;
    var tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
    var ang = Math.atan2(ty - p.y, tx - p.x);
    var err = (m.rng() * 2 - 1) * m.teams[p.team].f.passErr;
    var dist = CS.dist(p.x, p.y, tx, ty);
    kickBall(m, p, ang + err, CS.clamp(300 + dist * 1.15, 340, CS.PASS_SPEED + 90), false);
    p.passTarget = best;
  }

  function doShoot(m, p) {
    var t = p.team, dir = m.teams[t].dir;
    var gx = dir > 0 ? CS.PITCH.x + CS.PITCH.w : CS.PITCH.x;
    var gy = CS.goalY() + (m.rng() * 2 - 1) * (CS.GOAL_H / 2 - 14);
    var ang = Math.atan2(gy - p.y, gx - p.x);
    // An ARMED shot is the payoff of the chain rule: a struck rocket with a
    // fraction of the normal error, so a built chain usually converts.
    var err = (m.rng() * 2 - 1) * m.teams[t].f.shotErr * (m.armed[t] ? 0.3 : 1);
    var pow = CS.SHOT_SPEED * m.teams[t].f.shotPow * (m.armed[t] ? 1.12 : 1);
    kickBall(m, p, ang + err, pow, true);
  }

  function doTackle(m, p) {
    if (p.tackleCd > 0 || p.stagger > 0) return;
    p.tackleCd = CS.TACKLE_COOLDOWN;
    var b = m.ball;
    var foe = b.owner;
    p.x += Math.cos(p.face) * 7; p.y += Math.sin(p.face) * 7;
    if (foe && foe.team !== p.team && CS.dist(p.x, p.y, foe.x, foe.y) < CS.TACKLE_RANGE + 8) {
      var chance = 0.70 - CS.dist(p.x, p.y, foe.x, foe.y) / 160;
      if (m.rng() < chance) {
        breakChain(m, foe.team, false);
        b.owner = null; b.lastTouch = p.team; b.passTeam = -1; b.passer = null;
        b.vx = Math.cos(p.face) * 120; b.vy = Math.sin(p.face) * 120;
        foe.stagger = 0.45;
        m.events.push('tackleWin');
      } else {
        p.stagger = 0.32;
        m.events.push('tackleMiss');
      }
    } else if (!foe && CS.dist(p.x, p.y, b.x, b.y) < CS.TACKLE_RANGE) {
      gainPossession(m, p);
    } else {
      m.events.push('tackleMiss');
    }
  }

  // ---- AI -------------------------------------------------------------------
  function aiControl(m, p, dt) {
    var t = p.team, team = m.teams[t], b = m.ball, P = CS.PITCH;
    p.think -= dt;
    var owner = b.owner;
    var iAmOwner = owner === p;
    var teamHas = owner && owner.team === t;
    var goalX = team.dir > 0 ? P.x + P.w : P.x;
    var ownGoalX = team.dir > 0 ? P.x : P.x + P.w;

    if (p.role === 'GK') {
      var gx = ownGoalX + (team.dir > 0 ? 20 : -20);
      var gy = CS.clamp(b.y, CS.goalTop() + 16, CS.goalBot() - 16);
      if (iAmOwner) {
        p.tx = gx; p.ty = gy;
        if (p.think <= 0) { p.think = 0.4; doPass(m, p, null); }
      } else {
        // Step out a little when the ball is close and slow; when a shot is
        // coming at this goal, charge the shooter's line instead.
        var threat = CS.dist(p.x, p.y, b.x, b.y);
        var incoming = b.shotTeam !== -1 && b.shotTeam !== t;
        p.tx = gx + (threat < 150 ? (b.x - gx) * (incoming ? 0.42 : 0.25) : 0);
        p.ty = gy;
        if (incoming && ((team.dir > 0 && b.vx < -40) || (team.dir < 0 && b.vx > 40))) {
          // Read the shot: guard where it will cross the line, not where
          // the ball happens to be now.
          var tHit = (gx - b.x) / b.vx;
          if (tHit > 0 && tHit < 1.2) p.ty = CS.clamp(b.y + b.vy * tHit, CS.goalTop() + 10, CS.goalBot() - 10);
        }
        if (!owner && threat < 52 && Math.abs(b.vx) < 210) gainPossession(m, p);
        // A dribbler walking it in gets challenged, not watched.
        if (owner && owner.team !== t && threat < 42 && p.tackleCd <= 0) doTackle(m, p);
      }
      return;
    }

    if (iAmOwner) {
      var dGoal = CS.dist(p.x, p.y, goalX, CS.goalY());
      var pressured = false, mates = m.players, i;
      for (i = 0; i < mates.length; i++) if (mates[i].team !== t && CS.dist(p.x, p.y, mates[i].x, mates[i].y) < 62) pressured = true;
      if (p.think <= 0) {
        p.think = 0.22 + (1 - team.f.brain) * 0.25;
        var shootRange = 185 + team.f.brain * 70;
        if (m.armed[t]) shootRange = 340; // a built chain wants its shot taken
        if (dGoal < shootRange && Math.abs(p.y - CS.goalY()) < 190) doShoot(m, p);
        else if (pressured || m.rng() < (m.armed[t] ? 0.16 : 0.27)) doPass(m, p, null);
      }
      if (b.owner === p) { p.tx = goalX; p.ty = CS.goalY() + Math.sin(p.x * 0.01 + t) * 60; }
      return;
    }

    if (teamHas) {
      // Support: hold shape, drift toward the attacking third.
      var shift = (b.x - (P.x + P.w / 2)) * 0.34;
      p.tx = CS.clamp(p.homeX + shift + team.dir * 26, P.x + 14, P.x + P.w - 14);
      p.ty = CS.clamp(p.homeY + (b.y - CS.goalY()) * 0.22, P.y + 14, P.y + P.h - 14);
      return;
    }

    // Defending or chasing a loose ball.
    var mine = teamPlayers(m, t);
    var closest = null, cd = 1e9;
    for (var j = 0; j < mine.length; j++) { var d2 = CS.dist(mine[j].x, mine[j].y, b.x, b.y); if (mine[j].role !== 'GK' && d2 < cd) { cd = d2; closest = mine[j]; } }
    var deepThreat = team.dir > 0 ? b.x < P.x + P.w * 0.38 : b.x > P.x + P.w * 0.62;
    var secondChase = false;
    if (deepThreat && owner && owner.team !== t && p.role !== 'GK') {
      // Second man joins the press when the carrier is in our third.
      var sorted = mine.filter(function (q) { return q.role !== 'GK'; }).sort(function (a, c) { return CS.dist(a.x, a.y, b.x, b.y) - CS.dist(c.x, c.y, b.x, b.y); });
      secondChase = sorted[1] === p;
    }
    if (p === closest || secondChase || (!owner && cd > 90 && p.role === 'FWD')) {
      p.tx = b.x; p.ty = b.y;
      if (owner && owner.team !== t && CS.dist(p.x, p.y, owner.x, owner.y) < 38 && p.tackleCd <= 0) {
        if (m.rng() < team.f.press) doTackle(m, p);
      }
    } else if (p.role === 'DEF') {
      // Defenders who are not chasing sit goal-side of the ball.
      var ogx = team.dir > 0 ? P.x : P.x + P.w;
      p.tx = CS.clamp((b.x + ogx) / 2 + (p.homeX - (P.x + P.w / 2)) * 0.3, P.x + 14, P.x + P.w - 14);
      p.ty = CS.clamp((b.y + CS.goalY()) / 2 + (p.homeY - CS.goalY()) * 0.45, P.y + 14, P.y + P.h - 14);
    } else {
      var shift2 = (b.x - (P.x + P.w / 2)) * 0.30;
      p.tx = CS.clamp(p.homeX + shift2, P.x + 14, P.x + P.w - 14);
      p.ty = CS.clamp(p.homeY + (b.y - CS.goalY()) * 0.3, P.y + 14, P.y + P.h - 14);
    }
  }

  // ---- Human control ----------------------------------------------------------
  function humanControl(m, p, ctrl, dt) {
    var b = m.ball, t = p.team;
    var mv = ctrl.axis;
    var speedBase = 208 * m.teams[t].f.spd;
    var sprinting = ctrl.sprint && p.stamina > 0.05 && (mv.x !== 0 || mv.y !== 0);
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.30);
    else p.stamina = Math.min(1, p.stamina + dt * 0.16);
    var sp = speedBase * (sprinting ? 1.34 : 1) * (b.owner === p ? 0.94 : 1);
    p.tx = p.x + mv.x * 40; p.ty = p.y + mv.y * 40;
    p.humanVX = mv.x * sp; p.humanVY = mv.y * sp;
    if (mv.x !== 0 || mv.y !== 0) p.face = Math.atan2(mv.y, mv.x);
    else if (b.owner !== p) p.face = Math.atan2(b.y - p.y, b.x - p.x);

    if (b.owner === p) {
      if (ctrl.passHit) doPass(m, p, ctrl.aim);
      else if (ctrl.shootHit) { if (ctrl.aim) shootAt(m, p, ctrl.aim); else doShoot(m, p); }
    } else if (b.owner && b.owner.team === t) {
      if (ctrl.passHit) { /* a team-mate has it: call for it by switching handled in main */ }
    } else {
      if (ctrl.tackleHit) doTackle(m, p);
    }
  }

  function shootAt(m, p, point) {
    var t = p.team;
    var ang = Math.atan2(point.y - p.y, point.x - p.x);
    var err = (m.rng() * 2 - 1) * m.teams[t].f.shotErr * 0.7 * (m.armed[t] ? 0.3 : 1);
    kickBall(m, p, ang + err, CS.SHOT_SPEED * m.teams[t].f.shotPow * (m.armed[t] ? 1.12 : 1), true);
  }

  // Pick the outfield player a human should drive right now.
  function bestActive(m, t) {
    var b = m.ball, mine = teamPlayers(m, t), best = null, bd = 1e9;
    if (b.owner && b.owner.team === t) return m.players.indexOf(b.owner) % 5;
    for (var i = 0; i < mine.length; i++) {
      if (mine[i].role === 'GK') continue;
      var d = CS.dist(mine[i].x, mine[i].y, b.x, b.y);
      if (d < bd) { bd = d; best = i; }
    }
    return best === null ? 3 : best;
  }

  // ---- Goals and restarts -----------------------------------------------------
  function onGoal(m, scoringTeam) {
    var b = m.ball;
    var doubled = b.shotTeam === scoringTeam && b.shotArmed;
    var pts = doubled ? 2 : 1;
    m.teams[scoringTeam].score += pts;
    m.stats[scoringTeam].goals += pts;
    if (doubled) m.stats[scoringTeam].chainGoals++;
    m.lastScorer = scoringTeam;
    m.events.push(doubled ? 'chainGoal' : 'goal');
    if (doubled) setBanner(m, 'CHAIN GOAL! +' + pts, m.teams[scoringTeam].name + ' — four-pass chain converted. That one counts double.', 'goal');
    else setBanner(m, 'GOAL! ' + m.teams[scoringTeam].short, m.teams[scoringTeam].name + ' find the net', 'goal');
    for (var i = 0; i < 26; i++) {
      m.particles.push({ x: b.x, y: b.y, vx: (m.rng() * 2 - 1) * 260, vy: (m.rng() * 2 - 1) * 260,
                         life: 0.9, max: 0.9, col: doubled ? '#ffd94a' : '#ffffff', r: 2 + m.rng() * 3 });
    }
    if (typeof b.shotFromX === 'number') {
      var goalLineX = scoringTeam === 0 ? CS.PITCH.x + CS.PITCH.w : CS.PITCH.x;
      m.lastShotDist = CS.dist(b.shotFromX, b.shotFromY, goalLineX, CS.goalY());
    }
    if (m.teams[0].score <= m.teams[1].score - 2) m.trailed2[0] = true;
    if (m.teams[1].score <= m.teams[0].score - 2) m.trailed2[1] = true;
    if (m.goldenGoal) { endMatch(m, scoringTeam); return; }
    resetKickoff(m, 1 - scoringTeam);
    m.msg = 'GOAL';
  }

  function restart(m, kind, team, x, y) {
    // kind: 'throw' | 'goalkick' | 'corner'
    var b = m.ball;
    b.vx = 0; b.vy = 0; b.shotTeam = -1; b.shotArmed = false; b.passTeam = -1; b.passer = null;
    b.x = x; b.y = y;
    var mine = teamPlayers(m, team), best = null, bd = 1e9;
    for (var i = 0; i < mine.length; i++) {
      if (kind !== 'goalkick' && mine[i].role === 'GK') continue;
      var d = CS.dist(mine[i].x, mine[i].y, x, y);
      if (d < bd) { bd = d; best = mine[i]; }
    }
    if (kind === 'goalkick') best = mine[0];
    if (best) { best.x = x - m.teams[team].dir * 10; best.y = y; b.owner = best; b.lastTouch = team; }
    m.freeze = Math.max(m.freeze, 0.55);
  }

  function endMatch(m, forcedWinner) {
    m.over = true;
    if (typeof forcedWinner === 'number' && forcedWinner >= 0) m.winner = forcedWinner;
    else if (m.teams[0].score !== m.teams[1].score) m.winner = m.teams[0].score > m.teams[1].score ? 0 : 1;
    else m.winner = -1;
    m.events.push('fulltime');
  }

  // ---- Main update --------------------------------------------------------------
  function update(m, dt, controls) {
    if (m.over) { updateParticles(m, dt); return; }
    if (m.bannerT > 0) m.bannerT -= dt;
    if (m.freeze > 0) { m.freeze -= dt; updateParticles(m, dt); return; }

    m.time += dt;
    if (m.time >= m.duration) {
      if (m.mode === 'cup' && m.teams[0].score === m.teams[1].score && !m.goldenGoal) {
        m.goldenGoal = true; m.ot = 45; m.duration += 45;
        setBanner(m, 'GOLDEN GOAL', 'Level at full time — the next goal wins the tie', 'arm');
        m.events.push('whistle');
      } else if (!m.goldenGoal || m.time >= m.duration) {
        endMatch(m, -1);
        if (m.winner === -1 && m.mode === 'cup') {
          // Still level after golden goal: most shots on target advances; then the hosts.
          m.winner = m.stats[0].onTarget !== m.stats[1].onTarget ? (m.stats[0].onTarget > m.stats[1].onTarget ? 0 : 1) : 0;
        }
        updateParticles(m, dt);
        return;
      }
    }

    var b = m.ball, P = CS.PITCH, i, p;

    // Decide who each human drives.
    m.active[0] = bestActive(m, 0);
    if (m.humanAway) m.active[1] = bestActive(m, 1);

    // Control every player.
    for (i = 0; i < m.players.length; i++) {
      p = m.players[i];
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.stagger = Math.max(0, p.stagger - dt);
      p.humanVX = 0; p.humanVY = 0;
      var isHuman = (p.team === 0 && i % 5 === m.active[0] && controls[0]) ||
                    (p.team === 1 && m.humanAway && i % 5 === m.active[1] && controls[1]);
      if (isHuman) humanControl(m, p, controls[p.team], dt);
      else aiControl(m, p, dt);
    }

    // Switch-player requests: pass button while your team-mate has the ball
    // simply re-points the active marker (bestActive already follows play).

    // Move players toward targets (AI) or by velocity (human).
    for (i = 0; i < m.players.length; i++) {
      p = m.players[i];
      var speedBase = 196 * m.teams[p.team].f.spd * (p.role === 'GK' ? 1.18 : 1);
      if (p.stagger > 0) speedBase *= 0.25;
      if (p.humanVX !== 0 || p.humanVY !== 0) {
        p.vx = p.humanVX; p.vy = p.humanVY;
      } else {
        var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
        var hasBall = b.owner === p;
        var sp = speedBase * (hasBall ? 0.9 : 1);
        if (d > 4) { p.vx = dx / d * Math.min(sp, d * 6); p.vy = dy / d * Math.min(sp, d * 6); p.face = Math.atan2(p.vy, p.vx); }
        else { p.vx = 0; p.vy = 0; if (!hasBall) p.face = Math.atan2(b.y - p.y, b.x - p.x); }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = CS.clamp(p.x, P.x - 6, P.x + P.w + 6);
      p.y = CS.clamp(p.y, P.y + 8, P.y + P.h - 8);
      if (p.role === 'GK') p.x = CS.clamp(p.x, p.team === 0 ? P.x - 4 : P.x + P.w - 46, p.team === 0 ? P.x + 46 : P.x + P.w + 4);
    }

    // Gentle separation so players do not stack.
    for (i = 0; i < m.players.length; i++) for (var j = i + 1; j < m.players.length; j++) {
      var a = m.players[i], c = m.players[j];
      var ddx = c.x - a.x, ddy = c.y - a.y, dd = Math.sqrt(ddx * ddx + ddy * ddy);
      if (dd > 0.01 && dd < CS.PLAYER_R * 1.7) {
        var push = (CS.PLAYER_R * 1.7 - dd) * 0.5;
        a.x -= ddx / dd * push; a.y -= ddy / dd * push;
        c.x += ddx / dd * push; c.y += ddy / dd * push;
      }
    }

    // Ball.
    if (b.owner) {
      var o = b.owner;
      var fx = Math.cos(o.face), fy = Math.sin(o.face);
      if (Math.abs(o.vx) + Math.abs(o.vy) < 12) { fx = m.teams[o.team].dir; fy = 0; }
      b.x = o.x + fx * (CS.PLAYER_R + CS.BALL_R - 1);
      b.y = o.y + fy * (CS.PLAYER_R + CS.BALL_R - 1);
      b.vx = o.vx; b.vy = o.vy;
      m.stats[o.team].possession += dt;
      // Walking the ball over the line still counts.
      var inMouthO = b.y > CS.goalTop() && b.y < CS.goalBot();
      if (inMouthO && b.x < P.x - 2) { b.shotTeam = 1; b.shotArmed = false; onGoal(m, 1); }
      else if (inMouthO && b.x > P.x + P.w + 2) { b.shotTeam = 0; b.shotArmed = false; onGoal(m, 0); }
    } else {
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= CS.BALL_FRICTION; b.vy *= CS.BALL_FRICTION;
      if (b.loose > 0) b.loose -= dt;

      // Posts.
      var posts = [ { x: P.x, y: CS.goalTop() }, { x: P.x, y: CS.goalBot() }, { x: P.x + P.w, y: CS.goalTop() }, { x: P.x + P.w, y: CS.goalBot() } ];
      for (i = 0; i < posts.length; i++) {
        if (CS.dist(b.x, b.y, posts[i].x, posts[i].y) < CS.BALL_R + 4) {
          b.vx = -b.vx * 0.6 + (b.x < CS.W / 2 ? 60 : -60); b.vy = -b.vy * 0.6;
          if (b.shotTeam !== -1) m.events.push('post');
          b.shotTeam = -1; b.shotArmed = false;
        }
      }

      // Pickups.
      if (b.loose <= 0) {
        for (i = 0; i < m.players.length; i++) {
          p = m.players[i];
          if (p.kickCd > 0 || p.stagger > 0) continue;
          var spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          var reach = CS.PLAYER_R + CS.BALL_R + 3;
          var nearBall = CS.dist(p.x, p.y, b.x, b.y) < reach;
          if (!nearBall && p.role === 'GK' && typeof b.px === 'number') {
            // A fast shot can jump past the keeper in one step: test the
            // segment the ball actually travelled, not just its end point.
            var sx = b.x - b.px, sy = b.y - b.py, sl = sx * sx + sy * sy;
            var tt = sl > 0 ? ((p.x - b.px) * sx + (p.y - b.py) * sy) / sl : 0;
            tt = CS.clamp(tt, 0, 1);
            var diveBonus = (b.shotTeam !== -1 && b.shotTeam !== p.team) ? 14 : 6;
            nearBall = CS.dist(p.x, p.y, b.px + sx * tt, b.py + sy * tt) < reach + diveBonus;
          }
          if (nearBall) {
            if (p.role === 'GK' && b.shotTeam !== -1 && b.shotTeam !== p.team && spd > 200) {
              // Dive save — but a fast shot can beat the keeper: the quicker
              // it travels (an armed chain rocket most of all), the more
              // often it flashes past him instead of being parried.
              var saveChance = CS.clamp(1.25 - spd / 1600, 0.30, 0.90);
              if (m.rng() < saveChance) {
                b.vx = -b.vx * 0.5 + (p.team === 0 ? 250 : -250);
                b.vy = (m.rng() * 2 - 1) * 300;
                b.shotTeam = -1; b.shotArmed = false; b.passTeam = -1;
                m.events.push('save'); p.stagger = 0.3;
                breakChain(m, 1 - p.team, true);
              } else {
                // Beaten: he dives late and the ball is past him.
                p.stagger = 0.28; b.loose = 0.07;
                m.events.push('saveMiss');
              }
            } else if (spd < 430 || p.role === 'GK') {
              gainPossession(m, p);
            } else {
              // Heavy touch: deflect a fast ball slightly.
              b.vx *= 0.55; b.vy *= 0.55;
              if (b.passTeam !== -1 && b.passTeam !== p.team) { breakChain(m, b.passTeam, false); b.passTeam = -1; }
              b.lastTouch = p.team;
            }
            break;
          }
        }
      }

      // Goals and out of bounds.
      if (!b.owner) {
        var inMouth = b.y > CS.goalTop() && b.y < CS.goalBot();
        if (b.x < P.x - 4 && inMouth) onGoal(m, 1);
        else if (b.x > P.x + P.w + 4 && inMouth) onGoal(m, 0);
        else if (b.y < P.y - 2 || b.y > P.y + P.h + 2) {
          var lt = b.lastTouch;
          breakChain(m, lt, true);
          var throwTeam = lt === 0 ? 1 : 0;
          restart(m, 'throw', throwTeam, CS.clamp(b.x, P.x + 12, P.x + P.w - 12), b.y < P.y ? P.y + 10 : P.y + P.h - 10);
          m.events.push('whistleShort');
        } else if ((b.x < P.x - 8 || b.x > P.x + P.w + 8) && !inMouth) {
          var attacking = b.x < P.x ? 1 : 0; // team attacking that end
          var defending = 1 - attacking;
          breakChain(m, b.lastTouch, true);
          if (b.lastTouch === defending) {
            var cx = b.x < P.x ? P.x + 8 : P.x + P.w - 8;
            var cy = b.y < CS.goalY() ? P.y + 8 : P.y + P.h - 8;
            restart(m, 'corner', attacking, cx, cy);
          } else {
            var gx2 = defending === 0 ? P.x + 26 : P.x + P.w - 26;
            restart(m, 'goalkick', defending, gx2, CS.goalY());
          }
          m.events.push('whistleShort');
        }
      }
    }

    updateParticles(m, dt);
  }

  function updateParticles(m, dt) {
    for (var i = m.particles.length - 1; i >= 0; i--) {
      var q = m.particles[i];
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 300 * dt;
      if (q.life <= 0) m.particles.splice(i, 1);
    }
    if (m.bannerT > 0 && !m.over) m.bannerT -= dt;
  }

  return { newMatch: newMatch, update: update, teamPlayers: teamPlayers,
           doPass: doPass, doShoot: doShoot, setBanner: setBanner, endMatch: endMatch };
})();
