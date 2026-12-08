// Chainstrike Soccer — shared configuration.
// Every name, team, colour and number in this file was invented for this game.
// The one rule everything else hangs off:
//   RULE: string FOUR straight completed passes together and that team's
//   next shot is ARMED — if it goes in, the goal counts DOUBLE.
'use strict';

var CS = CS || {};

// ---- Canvas / pitch geometry (the canvas is 1280 x 800) -------------------
CS.W = 1280;
CS.H = 800;
CS.TOP_BAR = 56;          // score + clock strip
CS.BOTTOM_BAR = 58;       // controls + rule strip
CS.LEDGER_BAR = 24;       // quantity ledger strip, very bottom
CS.PITCH = { x: 46, y: 78, w: 1188, h: 586 };   // grass rectangle
CS.GOAL_W = 14;           // goal box depth drawn outside the line
CS.GOAL_H = 148;          // goal mouth height
CS.CENTER_R = 74;         // centre circle radius

CS.goalY = function () { return CS.PITCH.y + CS.PITCH.h / 2; };
CS.goalTop = function () { return CS.PITCH.y + (CS.PITCH.h - CS.GOAL_H) / 2; };
CS.goalBot = function () { return CS.goalTop() + CS.GOAL_H; };

// ---- Match tuning ----------------------------------------------------------
CS.CHAIN_NEED = 4;        // completed passes that arm a double goal
CS.PLAYER_R = 13;
CS.BALL_R = 7;
CS.BALL_FRICTION = 0.986;
CS.PASS_SPEED = 520;
CS.SHOT_SPEED = 760;
CS.TACKLE_RANGE = 26;
CS.TACKLE_COOLDOWN = 0.55;
CS.KICKOFF_FREEZE = 1.5;
CS.BANNER_TIME = 2.6;

// ---- Playable squads (pick one) -------------------------------------------
// spd / pas / sho are 1..5 ratings shown on the team cards.
CS.SQUADS = [
  { id: 'foxes',  name: 'Ember Foxes',  short: 'FOX', kit: '#ff7a29', trim: '#fff3e2', shorts: '#5a2400',
    spd: 3, pas: 4, sho: 3, style: 'Balanced passers. The chain is their best friend.' },
  { id: 'sharks', name: 'Tide Sharks',  short: 'SHA', kit: '#19b8c9', trim: '#e8fdff', shorts: '#06333d',
    spd: 5, pas: 3, sho: 3, style: 'Fastest legs in the league. Counter-attack merchants.' },
  { id: 'badgers', name: 'Iron Badgers', short: 'BAD', kit: '#f2c230', trim: '#232323', shorts: '#232323',
    spd: 2, pas: 3, sho: 4, style: 'Slow, stubborn, and they hit the ball very hard.' },
  { id: 'owls',   name: 'Night Owls',   short: 'OWL', kit: '#8a5fd6', trim: '#f1eaff', shorts: '#2a1650',
    spd: 3, pas: 5, sho: 2, style: 'Passing purists. Chains come naturally to them.' }
];

// ---- Rival pool (six of them, weakest to strongest) ------------------------
CS.RIVALS = [
  { id: 'rookies', name: 'Meadow Rookies',   short: 'ROO', kit: '#7ec850', trim: '#ffffff', shorts: '#1d4d12',
    ai: 0.55, spd: 0.86, sho: 0.72, press: 0.35, blurb: 'Keen, kind, and usually a step behind the ball.' },
  { id: 'pressers', name: 'Harbor Pressers', short: 'PRE', kit: '#3f7fe0', trim: '#ffffff', shorts: '#0d2650',
    ai: 0.68, spd: 0.95, sho: 0.82, press: 0.75, blurb: 'They chase everything. Beat the press, beat them.' },
  { id: 'scorpions', name: 'Dune Scorpions', short: 'SCO', kit: '#e05252', trim: '#ffe9e9', shorts: '#4d0d0d',
    ai: 0.76, spd: 1.0, sho: 0.9, press: 0.55, blurb: 'Patient, then one sting on the break.' },
  { id: 'wolves',  name: 'Frost Wolves',     short: 'WOL', kit: '#cfd8e3', trim: '#20303f', shorts: '#20303f',
    ai: 0.84, spd: 1.03, sho: 0.95, press: 0.65, blurb: 'Cold, organised, and hard to break down.' },
  { id: 'comets',  name: 'Royal Comets',     short: 'COM', kit: '#e8b4e0', trim: '#4a1050', shorts: '#4a1050',
    ai: 0.9, spd: 1.07, sho: 1.02, press: 0.7, blurb: 'All flair up front, all business at the back.' },
  { id: 'breakers', name: 'The Chainbreakers', short: 'BRK', kit: '#2b2b33', trim: '#ffd94a', shorts: '#101014',
    ai: 0.97, spd: 1.1, sho: 1.08, press: 0.85, blurb: 'Cup holders. They hunt your passing lanes on purpose.' }
];

// Cup draw: quarter-final, semi-final, final get harder each round.
CS.CUP_DRAW = [
  { round: 'QUARTER-FINAL', rival: 1 },
  { round: 'SEMI-FINAL',    rival: 3 },
  { round: 'FINAL',         rival: 5 }
];

// ---- Modes -----------------------------------------------------------------
CS.MODES = [
  { id: 'quick', name: 'QUICK MATCH', desc: 'One match, any rival, your call on the clock.' },
  { id: 'cup',   name: 'CUP RUN',     desc: 'Three ties: quarter, semi, final. Lift the Chain Cup.' },
  { id: 'duel',  name: '2P DUEL',     desc: 'Two humans, one keyboard. Bragging rights included.' }
];

CS.DURATIONS = [120, 180, 240]; // seconds: 2:00, 3:00, 4:00

// ---- Achievements (ten, saved between visits) ------------------------------
CS.ACHIEVEMENTS = [
  { id: 'first',    name: 'First Blood',     desc: 'Score your first goal' },
  { id: 'chain',    name: 'Chain Reaction',  desc: 'Convert an armed chain goal (+2)' },
  { id: 'hattrick', name: 'Hat-Trick Hero',  desc: 'Score 3 goals in one match' },
  { id: 'machine',  name: 'Passing Machine', desc: 'Complete 12 passes in one match' },
  { id: 'wall',     name: 'Brick Wall',      desc: 'Win a match without conceding' },
  { id: 'comeback', name: 'Comeback King',   desc: 'Win after trailing by 2 goals' },
  { id: 'champion', name: 'Cup Champion',    desc: 'Win the Cup Run' },
  { id: 'giant',    name: 'Giant Killer',    desc: 'Beat The Chainbreakers' },
  { id: 'sniper',   name: 'Sharpshooter',    desc: 'Score from beyond 380 pixels' },
  { id: 'lastgasp', name: 'Last Gasp',       desc: 'Score in the final 15 seconds' }
];

// The quantity ledger printed on the bottom strip of every screen and on the
// cover screenshot. Every number here is a real count from the lists above.
CS.LEDGER = '5v5  ·  4 SQUADS  ·  6 RIVALS  ·  3 MODES  ·  3 CUP TIES  ·  10 ACHIEVEMENTS  ·  CHAIN = 4 PASSES';

// ---- Small helpers ---------------------------------------------------------
CS.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
CS.lerp = function (a, b, t) { return a + (b - a) * t; };
CS.dist = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
CS.fmtClock = function (sec) {
  sec = Math.max(0, Math.ceil(sec));
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
};

// Deterministic RNG (mulberry32) so screenshot scenes and AI decisions in
// shot mode are identical on every load.
CS.makeRng = function (seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
