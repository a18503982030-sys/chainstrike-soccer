// Chainstrike Soccer — all drawing. One canvas, one painter: the pitch, the
// players, the HUD strips (score/clock on top, controls + rule underneath,
// quantity ledger at the very bottom) and every menu and end screen.
// The style is a single night-stadium palette used on every screen.
'use strict';

CS.Render = (function () {
  var INK = '#eaf6ee', DIM = '#9fc4ab', GOLD = '#ffd94a', PANEL = '#0d2417',
      PANEL2 = '#123420', LINE = 'rgba(255,255,255,.88)';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, s, x, y, size, col, align, bold) {
    ctx.font = (bold ? '700 ' : '400 ') + size + 'px "Trebuchet MS","Segoe UI",Verdana,sans-serif';
    ctx.fillStyle = col || INK;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function bar(ctx, x, y, w, h, frac, col, bg) {
    ctx.fillStyle = bg || 'rgba(255,255,255,.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  }

  // ---- Stadium + pitch -------------------------------------------------------
  function drawStands(ctx) {
    ctx.fillStyle = '#07130c';
    ctx.fillRect(0, 0, CS.W, CS.H);
    // Crowd: a dotted bowl around the pitch, deterministic per dot.
    var rng = CS.makeRng(99);
    var cols = ['#2c5a3c', '#386e49', '#245032', '#417a52', '#d8c58a', '#b8563f', '#5f83b8'];
    for (var i = 0; i < 900; i++) {
      var x = rng() * CS.W, y = rng() * CS.H;
      var P = CS.PITCH;
      if (x > P.x - 14 && x < P.x + P.w + 14 && y > P.y - 14 && y < P.y + P.h + 14) continue;
      if (y < CS.TOP_BAR || y > CS.H - CS.LEDGER_BAR - CS.BOTTOM_BAR) continue;
      ctx.fillStyle = cols[(rng() * cols.length) | 0];
      ctx.globalAlpha = 0.5 + rng() * 0.5;
      ctx.fillRect(x, y, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch(ctx) {
    var P = CS.PITCH, i;
    // Mowing stripes.
    for (i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#1d7a3d' : '#227f42';
      ctx.fillRect(P.x + (P.w / 12) * i, P.y, P.w / 12 + 1, P.h);
    }
    // Apron.
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 10;
    ctx.strokeRect(P.x - 5, P.y - 5, P.w + 10, P.h + 10);
    // Lines.
    ctx.strokeStyle = LINE; ctx.lineWidth = 2.5;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.beginPath(); ctx.moveTo(P.x + P.w / 2, P.y); ctx.lineTo(P.x + P.w / 2, P.y + P.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(P.x + P.w / 2, P.y + P.h / 2, CS.CENTER_R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = LINE;
    ctx.beginPath(); ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, Math.PI * 2); ctx.fill();
    // Boxes.
    var bw = 118, bh = 252, sw = 52, sh = 128;
    ctx.strokeRect(P.x, P.y + (P.h - bh) / 2, bw, bh);
    ctx.strokeRect(P.x + P.w - bw, P.y + (P.h - bh) / 2, bw, bh);
    ctx.strokeRect(P.x, P.y + (P.h - sh) / 2, sw, sh);
    ctx.strokeRect(P.x + P.w - sw, P.y + (P.h - sh) / 2, sw, sh);
    // Penalty spots + corner arcs.
    ctx.beginPath(); ctx.arc(P.x + 82, P.y + P.h / 2, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(P.x + P.w - 82, P.y + P.h / 2, 3.5, 0, Math.PI * 2); ctx.fill();
    drawGoal(ctx, P.x, -1);
    drawGoal(ctx, P.x + P.w, 1);
  }

  function drawGoal(ctx, lineX, dirOut) {
    var top = CS.goalTop(), h = CS.GOAL_H, depth = 20;
    var x0 = dirOut < 0 ? lineX - depth : lineX;
    ctx.fillStyle = 'rgba(240,248,255,.30)';
    ctx.fillRect(x0, top, depth, h);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x0, top + h * i / 5); ctx.lineTo(x0 + depth, top + h * i / 5); ctx.stroke(); }
    for (var j = 1; j < 3; j++) { var gx = x0 + depth * j / 3; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + h); ctx.stroke(); }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, depth, h);
  }

  // ---- HUD strips --------------------------------------------------------------
  function chainPips(ctx, m, t, x, y, alignRight) {
    for (var i = 0; i < CS.CHAIN_NEED; i++) {
      var px = alignRight ? x - i * 17 : x + i * 17;
      ctx.beginPath();
      ctx.arc(px, y, 6, 0, Math.PI * 2);
      var lit = m.armed[t] || i < m.chain[t];
      ctx.fillStyle = lit ? GOLD : 'rgba(255,255,255,.18)';
      ctx.fill();
      if (m.armed[t]) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  function drawTopBar(ctx, m, label) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, CS.W, CS.TOP_BAR);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, CS.TOP_BAR - 3, CS.W, 3);
    var h = m.teams[0], a = m.teams[1];
    // Home block.
    ctx.fillStyle = h.def.kit; ctx.fillRect(18, 12, 30, 30);
    text(ctx, h.short, 33, 28, 13, '#10130f', 'center', true);
    text(ctx, h.name.toUpperCase(), 58, 20, 15, INK, 'left', true);
    chainPips(ctx, m, 0, 60, 40, false);
    if (m.armed[0]) text(ctx, 'ARMED ×2', 140, 40, 12, GOLD, 'left', true);
    // Away block (mirrored).
    ctx.fillStyle = a.def.kit; ctx.fillRect(CS.W - 48, 12, 30, 30);
    text(ctx, a.short, CS.W - 33, 28, 13, '#10130f', 'center', true);
    text(ctx, a.name.toUpperCase(), CS.W - 58, 20, 15, INK, 'right', true);
    chainPips(ctx, m, 1, CS.W - 60, 40, true);
    if (m.armed[1]) text(ctx, 'ARMED ×2', CS.W - 140, 40, 12, GOLD, 'right', true);
    // Score + clock in the middle.
    text(ctx, h.score + ' — ' + a.score, CS.W / 2, 22, 30, '#ffffff', 'center', true);
    var clock = m.goldenGoal ? 'GOLDEN GOAL · ' + CS.fmtClock(Math.max(0, m.duration - m.time)) + ' left' : CS.fmtClock(m.time) + ' / ' + CS.fmtClock(m.duration);
    text(ctx, clock, CS.W / 2 - 62, 44, 14, GOLD, 'right', true);
    text(ctx, label || '', CS.W / 2 + 62, 44, 14, DIM, 'left', true);
  }

  function drawBottomBars(ctx, hint) {
    var y = CS.PITCH.y + CS.PITCH.h + 8;
    ctx.fillStyle = PANEL;
    rr(ctx, 46, y, CS.PITCH.w, CS.BOTTOM_BAR, 8); ctx.fill();
    text(ctx, hint, CS.W / 2, y + 19, 15, INK, 'center', false);
    text(ctx, 'THE CHAIN RULE: 4 straight completed passes arm your next shot — score with it and the goal counts DOUBLE. Lose the ball and the chain breaks.',
         CS.W / 2, y + 42, 14, GOLD, 'center', true);
    // Ledger strip, very bottom.
    ctx.fillStyle = '#050d08';
    ctx.fillRect(0, CS.H - CS.LEDGER_BAR, CS.W, CS.LEDGER_BAR);
    text(ctx, 'CHAINSTRIKE SOCCER  ·  ' + CS.LEDGER, CS.W / 2, CS.H - CS.LEDGER_BAR / 2 + 1, 13, DIM, 'center', true);
  }

  var HINT_SOLO = 'WASD / Arrows move · SHIFT sprint · SPACE pass · K shoot · L tackle · Click = pass to pointer · Right-click = shoot · P pause · M mute';
  var HINT_DUEL = 'P1: WASD + F pass, G shoot, H tackle · P2: Arrows + . pass, / shoot, \' tackle · P pause · M mute';

  // ---- Players + ball ---------------------------------------------------------
  var SKIN = ['#f2c79b', '#c68850', '#8a5a2e', '#f7d7ae', '#6e4520'];

  function drawPlayer(ctx, m, p, isActive) {
    var team = m.teams[p.team];
    ctx.fillStyle = 'rgba(0,0,0,.30)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (m.armed[p.team] && m.ball.owner === p) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, CS.PLAYER_R + 7, 0, Math.PI * 2); ctx.stroke();
    }
    // Legs hint by facing.
    ctx.fillStyle = team.def.shorts;
    ctx.beginPath(); ctx.arc(p.x, p.y + 4, CS.PLAYER_R - 3, 0, Math.PI * 2); ctx.fill();
    // Shirt.
    ctx.fillStyle = team.def.kit;
    ctx.beginPath(); ctx.arc(p.x, p.y, CS.PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.def.trim;
    ctx.fillRect(p.x - CS.PLAYER_R, p.y - 3, CS.PLAYER_R * 2, 4);
    // Head.
    ctx.fillStyle = SKIN[(p.num + p.team * 3) % SKIN.length];
    ctx.beginPath(); ctx.arc(p.x + Math.cos(p.face) * 3, p.y - 2 + Math.sin(p.face) * 3, 5.5, 0, Math.PI * 2); ctx.fill();
    // Number.
    text(ctx, String(p.num), p.x, p.y + 1, 11, p.team === 0 ? '#10130f' : '#10130f', 'center', true);
    if (p.role === 'GK') {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, CS.PLAYER_R + 2.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (isActive) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - CS.PLAYER_R - 16);
      ctx.lineTo(p.x + 7, p.y - CS.PLAYER_R - 16);
      ctx.lineTo(p.x, p.y - CS.PLAYER_R - 7);
      ctx.closePath(); ctx.fill();
      bar(ctx, p.x - 14, p.y + CS.PLAYER_R + 6, 28, 4, p.stamina, '#7be495', 'rgba(0,0,0,.4)');
    }
    if (p.stagger > 0) text(ctx, '✦', p.x + 10, p.y - 14, 13, GOLD, 'center', true);
  }

  function drawBall(ctx, m) {
    var b = m.ball;
    if (b.shotArmed && !b.owner) {
      ctx.strokeStyle = 'rgba(255,217,74,.75)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.07, b.y - b.vy * 0.07); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, CS.BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17251b';
    ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x - 4, b.y - 3, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 4, b.y + 3, 1.6, 0, Math.PI * 2); ctx.fill();
    if (b.shotArmed && !b.owner) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, CS.BALL_R + 4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawBanner(ctx, m) {
    if (!m.banner || m.bannerT <= 0) return;
    var pop = Math.min(1, (CS.BANNER_TIME - m.bannerT) * 5 + 0.2);
    var w = 860 * pop, h = 118;
    var x = (CS.W - w) / 2, y = CS.PITCH.y + CS.PITCH.h / 2 - h / 2 - 30;
    ctx.save();
    ctx.globalAlpha = Math.min(1, m.bannerT * 2.2);
    var col = m.banner.kind === 'goal' ? '#14532d' : m.banner.kind === 'arm' ? '#5a4300' : m.banner.kind === 'break' ? '#5c1a1a' : '#173a5c';
    ctx.fillStyle = col;
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = m.banner.kind === 'break' ? '#ff8a7a' : GOLD; ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 14); ctx.stroke();
    text(ctx, m.banner.text, CS.W / 2, y + 42, 44, '#ffffff', 'center', true);
    if (m.banner.sub) text(ctx, m.banner.sub, CS.W / 2, y + 84, 17, GOLD, 'center', false);
    ctx.restore();
  }

  function drawParticles(ctx, m) {
    for (var i = 0; i < m.particles.length; i++) {
      var q = m.particles[i];
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.col;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Match screen -------------------------------------------------------------
  function drawMatch(ctx, app) {
    var m = app.match;
    drawStands(ctx);
    drawPitch(ctx);
    var i;
    for (i = 0; i < m.players.length; i++) {
      var p = m.players[i];
      var isActive = (p.team === 0 && i % 5 === m.active[0]) || (m.humanAway && p.team === 1 && i % 5 === m.active[1]);
      drawPlayer(ctx, m, p, isActive);
    }
    drawBall(ctx, m);
    drawParticles(ctx, m);
    drawTopBar(ctx, m, app.matchLabel);
    if (m.freeze > 0 && !m.over) text(ctx, m.msg, CS.W / 2, CS.PITCH.y + 44, 20, '#ffffff', 'center', true);
    drawBanner(ctx, m);
    drawBottomBars(ctx, m.humanAway ? HINT_DUEL : HINT_SOLO);
    if (app.screen === 'pause') {
      ctx.fillStyle = 'rgba(3,10,6,.72)'; ctx.fillRect(0, 0, CS.W, CS.H);
      text(ctx, 'PAUSED', CS.W / 2, 360, 54, '#ffffff', 'center', true);
      text(ctx, 'P or Esc to resume · Q to quit to menu', CS.W / 2, 410, 19, DIM, 'center', false);
    }
  }

  // ---- Menu / setup screens -------------------------------------------------------
  function drawCard(ctx, x, y, w, h, selected, fill) {
    ctx.fillStyle = fill || PANEL2;
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,.18)';
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(ctx, x, y, w, h, 10); ctx.stroke();
  }

  function statDots(ctx, x, y, n, col) {
    for (var i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(x + i * 15, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = i < n ? (col || GOLD) : 'rgba(255,255,255,.15)'; ctx.fill();
    }
  }

  function drawMenu(ctx, app) {
    drawStands(ctx);
    drawPitch(ctx);
    ctx.fillStyle = 'rgba(4,14,8,.55)';
    ctx.fillRect(CS.PITCH.x, CS.PITCH.y, CS.PITCH.w, CS.PITCH.h);
    text(ctx, 'CHAINSTRIKE', CS.W / 2, 148, 74, '#ffffff', 'center', true);
    text(ctx, 'S O C C E R', CS.W / 2, 198, 30, GOLD, 'center', true);
    text(ctx, 'Four straight passes arm a double goal. Lose the ball, lose the chain.', CS.W / 2, 240, 21, INK, 'center', false);
    var i, x;
    for (i = 0; i < CS.MODES.length; i++) {
      x = 196 + i * 308;
      drawCard(ctx, x, 286, 280, 118, app.menuIdx === i);
      text(ctx, CS.MODES[i].name, x + 140, 322, 24, '#ffffff', 'center', true);
      wrapText(ctx, CS.MODES[i].desc, x + 140, 356, 240, 16, DIM);
      text(ctx, app.menuIdx === i ? '▶ ENTER / CLICK' : (i + 1) + '', x + 140, 388, 13, GOLD, 'center', true);
    }
    // Achievements strip.
    text(ctx, 'ACHIEVEMENTS  ' + app.unlockedCount + ' / ' + CS.ACHIEVEMENTS.length, CS.W / 2, 448, 16, GOLD, 'center', true);
    for (i = 0; i < CS.ACHIEVEMENTS.length; i++) {
      var a = CS.ACHIEVEMENTS[i], col = i % 5, row = Math.floor(i / 5);
      var ax = 196 + col * 182, ay = 472 + row * 54;
      var got = app.achievements[a.id];
      ctx.fillStyle = got ? 'rgba(255,217,74,.16)' : 'rgba(255,255,255,.05)';
      rr(ctx, ax, ay, 170, 44, 7); ctx.fill();
      text(ctx, (got ? '★ ' : '☆ ') + a.name, ax + 85, ay + 15, 12.5, got ? GOLD : DIM, 'center', true);
      text(ctx, a.desc, ax + 85, ay + 32, 10, DIM, 'center', false);
    }
    text(ctx, 'Pick a mode with ← → and Enter, or click it.  M toggles sound.', CS.W / 2, 622, 15, DIM, 'center', false);
    drawLedgerOnly(ctx);
  }

  function drawLedgerOnly(ctx) {
    ctx.fillStyle = '#050d08';
    ctx.fillRect(0, CS.H - CS.LEDGER_BAR, CS.W, CS.LEDGER_BAR);
    text(ctx, 'CHAINSTRIKE SOCCER  ·  ' + CS.LEDGER, CS.W / 2, CS.H - CS.LEDGER_BAR / 2 + 1, 13, DIM, 'center', true);
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, CS.W, CS.TOP_BAR);
    ctx.fillStyle = GOLD; ctx.fillRect(0, CS.TOP_BAR - 3, CS.W, 3);
    text(ctx, 'CHAINSTRIKE SOCCER', 24, 28, 20, '#ffffff', 'left', true);
    text(ctx, 'THE CHAIN RULE GAME', CS.W - 24, 28, 14, GOLD, 'right', true);
  }

  function wrapText(ctx, s, cx, y, maxW, size, col) {
    ctx.font = '400 ' + size + 'px "Trebuchet MS","Segoe UI",Verdana,sans-serif';
    var words = s.split(' '), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = words[i]; } else line = t;
    }
    if (line) lines.push(line);
    for (i = 0; i < lines.length; i++) text(ctx, lines[i], cx, y + i * (size + 4), size, col, 'center', false);
    return lines.length;
  }

  function drawSetup(ctx, app) {
    drawStands(ctx); drawPitch(ctx);
    ctx.fillStyle = 'rgba(4,14,8,.62)';
    ctx.fillRect(CS.PITCH.x, CS.PITCH.y, CS.PITCH.w, CS.PITCH.h);
    drawLedgerOnly(ctx);
    var modeName = CS.MODES[app.modeIdx].name;
    text(ctx, modeName + ' — PICK YOUR SQUAD', CS.W / 2, 108, 30, '#ffffff', 'center', true);
    var i, x;
    for (i = 0; i < CS.SQUADS.length; i++) {
      var s = CS.SQUADS[i];
      x = 96 + i * 278;
      drawCard(ctx, x, 138, 254, 196, app.squadIdx === i);
      ctx.fillStyle = s.kit; ctx.fillRect(x + 87, 156, 80, 52);
      text(ctx, s.short, x + 127, 183, 22, '#10130f', 'center', true);
      text(ctx, s.name, x + 127, 230, 19, '#ffffff', 'center', true);
      text(ctx, 'SPD', x + 30, 258, 12, DIM, 'left', true); statDots(ctx, x + 78, 258, s.spd);
      text(ctx, 'PAS', x + 30, 282, 12, DIM, 'left', true); statDots(ctx, x + 78, 282, s.pas);
      text(ctx, 'SHO', x + 30, 306, 12, DIM, 'left', true); statDots(ctx, x + 78, 306, s.sho);
      wrapText(ctx, s.style, x + 127, 330, 220, 12, DIM);
    }
    if (app.setupStage === 0) {
      text(ctx, '← → pick a squad · Enter to continue', CS.W / 2, 372, 17, GOLD, 'center', true);
      return;
    }
    if (app.modeIdx === 2) {
      text(ctx, 'PLAYER 2 SQUAD', CS.W / 2, 384, 20, '#ffffff', 'center', true);
      for (i = 0; i < CS.SQUADS.length; i++) {
        var s2 = CS.SQUADS[i];
        x = 96 + i * 278;
        drawCard(ctx, x, 408, 254, 84, app.squad2Idx === i);
        ctx.fillStyle = s2.kit; ctx.fillRect(x + 16, 430, 52, 40);
        text(ctx, s2.short, x + 42, 451, 15, '#10130f', 'center', true);
        text(ctx, s2.name, x + 80, 440, 16, '#ffffff', 'left', true);
        text(ctx, 'SPD ' + s2.spd + ' · PAS ' + s2.pas + ' · SHO ' + s2.sho, x + 80, 466, 13, DIM, 'left', false);
      }
      text(ctx, 'A / D pick player 2 squad · Enter to kick off', CS.W / 2, 524, 17, GOLD, 'center', true);
    } else if (app.modeIdx === 1) {
      var tie = CS.CUP_DRAW[app.cupRound];
      var rv = CS.RIVALS[tie.rival];
      text(ctx, 'CUP ' + tie.round + '  vs  ' + rv.name.toUpperCase(), CS.W / 2, 400, 26, '#ffffff', 'center', true);
      text(ctx, rv.blurb, CS.W / 2, 436, 16, DIM, 'center', false);
      text(ctx, 'Win to advance. A draw goes to golden goal.', CS.W / 2, 466, 15, DIM, 'center', false);
      text(ctx, 'Enter to kick off · Esc back', CS.W / 2, 524, 17, GOLD, 'center', true);
    } else {
      text(ctx, 'PICK A RIVAL', CS.W / 2, 384, 20, '#ffffff', 'center', true);
      for (i = 0; i < CS.RIVALS.length; i++) {
        var r = CS.RIVALS[i], cx2 = i % 3, cy2 = Math.floor(i / 3);
        x = 196 + cx2 * 308;
        var y = 408 + cy2 * 74;
        drawCard(ctx, x, y, 280, 62, app.rivalIdx === i);
        ctx.fillStyle = r.kit; ctx.fillRect(x + 12, y + 14, 40, 34);
        text(ctx, r.short, x + 32, y + 32, 13, '#10130f', 'center', true);
        text(ctx, r.name, x + 62, y + 24, 15, '#ffffff', 'left', true);
        text(ctx, r.blurb, x + 62, y + 45, 11, DIM, 'left', false);
      }
      text(ctx, 'Match length:  ' + CS.DURATIONS.map(function (d, di) { return (di === app.durIdx ? '▶ ' : '') + CS.fmtClock(d); }).join('   ') +
           '   ·   ↑ ↓ rival · W/S length · Enter kick off', CS.W / 2, 584, 16, GOLD, 'center', true);
    }
    drawBottomBars(ctx, app.modeIdx === 2 ? HINT_DUEL : HINT_SOLO);
  }

  // ---- End screen -----------------------------------------------------------------
  function drawEnd(ctx, app) {
    drawMatch(ctx, app);
    var m = app.match;
    ctx.fillStyle = 'rgba(3,10,6,.78)';
    ctx.fillRect(0, CS.TOP_BAR, CS.W, CS.H - CS.TOP_BAR - CS.LEDGER_BAR);
    var won = m.winner === 0, lost = m.winner === 1;
    var title = app.modeIdx === 1 && won && app.cupRound === 2 ? '🏆 CUP CHAMPIONS!'
      : won ? 'FULL TIME — YOU WIN!' : lost ? 'FULL TIME — ' + m.teams[1].name.toUpperCase() + ' WIN' : 'FULL TIME — DRAW';
    text(ctx, title, CS.W / 2, 128, 40, won ? GOLD : '#ffffff', 'center', true);
    text(ctx, m.teams[0].name + '  ' + m.teams[0].score + ' — ' + m.teams[1].score + '  ' + m.teams[1].name, CS.W / 2, 172, 24, INK, 'center', true);
    var rows = [
      ['Shots', m.stats[0].shots, m.stats[1].shots],
      ['On target', m.stats[0].onTarget, m.stats[1].onTarget],
      ['Completed passes', m.stats[0].passes, m.stats[1].passes],
      ['Chain goals (×2)', m.stats[0].chainGoals, m.stats[1].chainGoals],
      ['Possession', Math.round(100 * m.stats[0].possession / Math.max(1, m.stats[0].possession + m.stats[1].possession)) + '%',
                     Math.round(100 * m.stats[1].possession / Math.max(1, m.stats[0].possession + m.stats[1].possession)) + '%']
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = 224 + i * 34;
      text(ctx, String(rows[i][1]), CS.W / 2 - 130, y, 19, '#ffffff', 'right', true);
      text(ctx, rows[i][0], CS.W / 2, y, 16, DIM, 'center', false);
      text(ctx, String(rows[i][2]), CS.W / 2 + 130, y, 19, '#ffffff', 'left', true);
    }
    var ny = 224 + rows.length * 34 + 16;
    if (app.justUnlocked.length) {
      text(ctx, 'NEW ACHIEVEMENTS: ' + app.justUnlocked.map(function (a) { return '★ ' + a.name; }).join('   '), CS.W / 2, ny, 17, GOLD, 'center', true);
      ny += 32;
    }
    if (app.modeIdx === 1) {
      if (won && app.cupRound < 2) text(ctx, 'Enter — play the ' + CS.CUP_DRAW[app.cupRound + 1].round.toLowerCase(), CS.W / 2, ny, 18, '#7be495', 'center', true);
      else if (won) text(ctx, 'The Chain Cup is yours. It is very shiny and entirely imaginary.', CS.W / 2, ny, 16, DIM, 'center', false);
      else text(ctx, 'Cup run over. Enter — back to the menu and try again.', CS.W / 2, ny, 16, DIM, 'center', false);
      ny += 34;
    }
    text(ctx, 'Enter — rematch / continue · Esc — menu', CS.W / 2, ny + 8, 16, INK, 'center', false);
  }

  function draw(ctx, app) {
    if (app.screen === 'menu') drawMenu(ctx, app);
    else if (app.screen === 'setup') drawSetup(ctx, app);
    else if (app.screen === 'end') drawEnd(ctx, app);
    else drawMatch(ctx, app);
  }

  return { draw: draw, drawMatch: drawMatch, drawTopBar: drawTopBar, drawBottomBars: drawBottomBars,
           drawBanner: drawBanner, drawPitch: drawPitch, drawStands: drawStands, text: text, HINT_SOLO: HINT_SOLO, HINT_DUEL: HINT_DUEL };
})();
