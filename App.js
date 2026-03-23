import React, { useRef, useCallback, useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Dimensions, StatusBar, Platform,
} from 'react-native';
import Svg, {
  Circle, Rect, Polygon, Line, G, Ellipse, Path,
} from 'react-native-svg';

// ============================================================
// SCREEN CONSTANTS
// ============================================================
const { width: SW, height: SH } = Dimensions.get('window');
const CX = SW / 2;
const CY = SH / 2;
const PLAYER_R = 28;
const MATCH_TIME = 600;

// ============================================================
// VIRTUAL JOYSTICK CONSTANTS
// ============================================================
const JOY_X        = SW - 90;
const JOY_Y        = SH - 130;
const JOY_BASE_R   = 58;
const JOY_STICK_R  = 26;
const JOY_MAX_DRAG = 46;
const KILLS_PER_LV = 10;
const PLAYER_MAX_HP = 20;
const BULLET_LIFETIME = 2.8;
const ROCKET_LIFETIME = 4.5;

// ============================================================
// ENEMY DEFINITIONS
// ============================================================
const ENEMY_DEFS = {
  square:  { hp: 1,  speed: 65,  size: 17, color: '#FF4444', dmg: 1 },
  diamond: { hp: 1,  speed: 120, size: 14, color: '#FFAA22', dmg: 1 },
  hexagon: { hp: 5,  speed: 42,  size: 22, color: '#AA44FF', dmg: 2 },
};
const BOSS_DEFS = [
  null,
  { hp: 150, speed: 45, size: 44, color: '#FF3300', outline: '#FF8844', dmg: 3, sides: 5 }, // 4分ボス
  { hp: 300, speed: 58, size: 55, color: '#CC00FF', outline: '#EE88FF', dmg: 5, sides: 8 }, // 8分ボス
];

// ============================================================
// WEAPON LEVEL CONFIGS
// ============================================================
const PISTOL_CFG = [
  null,
  { bullets: 1, spread: 0,    rate: 0.55, speed: 320, dmg: 1 }, // Lv1
  { bullets: 1, spread: 0,    rate: 0.30, speed: 320, dmg: 1 }, // Lv2 連射速度上昇
  { bullets: 2, spread: 0.28, rate: 0.30, speed: 340, dmg: 1 }, // Lv3 2方向拡散
  { bullets: 2, spread: 0.28, rate: 0.16, speed: 340, dmg: 1 }, // Lv4 さらに連射速度上昇
  { bullets: 4, spread: 0.28, rate: 0.16, speed: 360, dmg: 1 }, // Lv5 4方向拡散
];
const SABER_CFG = [
  null,
  { count: 1, radius: 55, size: 32, rotSpeed: 2.0 }, // Lv1
  { count: 1, radius: 65, size: 48, rotSpeed: 2.0 }, // Lv2
  { count: 1, radius: 65, size: 48, rotSpeed: 3.4 }, // Lv3
  { count: 2, radius: 65, size: 48, rotSpeed: 3.4 }, // Lv4
  { count: 4, radius: 68, size: 52, rotSpeed: 4.8 }, // Lv5
];
const ROCKET_CFG = [
  null,
  { count: 1, exR: 60,  rate: 2.8, speed: 200, homing: true, dmg: 5  }, // Lv1
  { count: 2, exR: 60,  rate: 2.8, speed: 200, homing: true, dmg: 5  }, // Lv2
  { count: 2, exR: 90,  rate: 2.5, speed: 200, homing: true, dmg: 5  }, // Lv3
  { count: 3, exR: 90,  rate: 2.5, speed: 200, homing: true, dmg: 6  }, // Lv4
  { count: 1, exR: 260, rate: 2.2, speed: 210, homing: true, dmg: 20 }, // Lv5 大爆発
];
const LASER_CFG = [
  null,
  { width: 5,  dmg: 8,  back: false, forks: 1 }, // Lv1
  { width: 5,  dmg: 14, back: false, forks: 1 }, // Lv2
  { width: 12, dmg: 14, back: false, forks: 1 }, // Lv3
  { width: 12, dmg: 14, back: false, forks: 3 }, // Lv4 3方向
  { width: 10, dmg: 16, back: false, forks: 5 }, // Lv5 5方向
];
const SLASH_CFG = [
  null,
  { count: 1, size: 30, speed: 200, rate: 1.4, dmg: 3 }, // Lv1
  { count: 2, size: 30, speed: 200, rate: 1.4, dmg: 3 }, // Lv2 斬撃2つ
  { count: 2, size: 46, speed: 200, rate: 1.4, dmg: 4 }, // Lv3 サイズ上昇
  { count: 2, size: 46, speed: 200, rate: 0.8, dmg: 4 }, // Lv4 CT減少
  { count: 4, size: 46, speed: 200, rate: 0.8, dmg: 5 }, // Lv5 斬撃4つ
];

// ============================================================
// WEAPON METADATA
// ============================================================
const WEAPON_NAMES   = { pistol: 'ピストル', beamSaber: 'ビームサーベル', rocketLauncher: 'ロケット', laserBeam: 'レーザー', slash: '斬撃' };
const WEAPON_COLORS  = { pistol: '#4488FF', beamSaber: '#44FFEE', rocketLauncher: '#FF8844', laserBeam: '#FF44FF', slash: '#AAEEFF' };
const WEAPON_DESCS   = {
  pistol:         ['', 'Lv1: 弾1発', 'Lv2: 連射速度上昇', 'Lv3: 2方向拡散', 'Lv4: さらに連射速度上昇', 'Lv5: 4方向拡散 ★'],
  beamSaber:      ['', 'Lv1: 周回刃', 'Lv2: サイズ拡大', 'Lv3: 回転UP', 'Lv4: 刃2本', 'Lv5: 刃4本 ★'],
  rocketLauncher: ['', 'Lv1: 爆発弾1発', 'Lv2: 2発発射', 'Lv3: 爆発拡大', 'Lv4: 3発発射', 'Lv5: 大爆発 ★'],
  laserBeam:      ['', 'Lv1: 持続レーザー', 'Lv2: ダメージUP', 'Lv3: 太さUP', 'Lv4: 3方向', 'Lv5: 5方向 ★'],
  slash:          ['', 'Lv1: 斬撃1つ', 'Lv2: 斬撃2つ', 'Lv3: サイズ上昇', 'Lv4: CT減少', 'Lv5: 斬撃4つ ★'],
};

// ============================================================
// UTILITIES
// ============================================================
let _nextId = 0;
const uid = () => ++_nextId;
const dist  = (ax, ay, bx, by) => Math.sqrt((ax-bx)**2 + (ay-by)**2);
const dist2 = (ax, ay, bx, by) => (ax-bx)**2 + (ay-by)**2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function spawnPos() {
  const m = 35;
  const side = Math.random() * 4 | 0;
  if (side === 0) return { x: Math.random() * SW, y: -m };
  if (side === 1) return { x: SW + m, y: Math.random() * SH };
  if (side === 2) return { x: Math.random() * SW, y: SH + m };
  return { x: -m, y: Math.random() * SH };
}

function pickEnemyType(level) {
  const w = level < 3 ? [8,2,0] : level < 5 ? [6,3,1] : level < 8 ? [5,3,2] : [4,3,3];
  const types = ['square','diamond','hexagon'];
  let r = Math.random() * (w[0]+w[1]+w[2]);
  for (let i = 0; i < 3; i++) { r -= w[i]; if (r <= 0) return types[i]; }
  return 'square';
}

function polyPoints(cx, cy, r, sides, rot = 0) {
  return Array.from({length: sides}, (_, i) => {
    const a = (i * Math.PI * 2 / sides) + rot;
    return `${(cx + r*Math.cos(a)).toFixed(1)},${(cy + r*Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}
function hexPoints(cx, cy, r) {
  return Array.from({length:6}, (_,i) => {
    const a = (i * Math.PI / 3) - Math.PI/6;
    return `${(cx + r*Math.cos(a)).toFixed(1)},${(cy + r*Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

function makeBullet(x, y, angle, speed, dmg) {
  return { id: uid(), x, y, vx: Math.cos(angle)*speed, vy: Math.sin(angle)*speed, dmg, life: BULLET_LIFETIME };
}

// ============================================================
// GAME STATE
// ============================================================
function initGS() {
  return {
    phase: 'start',
    playerHP: PLAYER_MAX_HP,
    level: 1,
    kills: 0,
    killsInLevel: 0,
    killsNeeded: 10,      // レベルアップに必要なキル数（レベルごとに増加）
    attackMult: 1.0,      // 全武器ダメージ倍率
    timeLeft: MATCH_TIME,
    aimAngle: -Math.PI / 2,
    weapons: { pistol: 1, beamSaber: 0, rocketLauncher: 0, laserBeam: 0, slash: 0 },
    enemies: [],
    bullets: [],
    rockets: [],
    slashes: [],
    particles: [],
    explosions: [],
    bosses: [],
    bossSpawned: [false, false],
    spawnTimer: 0,
    pistolTimer: 0,
    rocketTimer: 0,
    slashTimer: 0,
    saberAngle: 0,
    levelUpChoices: [],
    invincibleTimer: 0,
  };
}

// ============================================================
// KILL + LEVEL UP
// ============================================================
function killEnemy(gs, e) {
  e.hp = 0;
  gs.kills++;
  gs.killsInLevel++;
  // Death burst
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 110;
    gs.particles.push({ id: uid(), x: e.x, y: e.y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 0.7, maxLife: 0.7, color: e.color, size: 4+Math.random()*4 });
  }
  if (gs.killsInLevel >= gs.killsNeeded) {
    gs.killsInLevel -= gs.killsNeeded;
    gs.level++;
    gs.killsNeeded = 10 + (gs.level - 1) * 5; // Lv2→15, Lv3→20, Lv4→25...
    gs.phase = 'levelup';
    gs.levelUpChoices = generateUpgrades(gs);
  }
}

function generateUpgrades(gs) {
  const opts = [];
  for (const k of ['pistol','beamSaber','rocketLauncher','laserBeam','slash']) {
    const lv = gs.weapons[k];
    if (lv < 5) {
      opts.push({ id: uid(), type: 'weapon', weapon: k, nextLv: lv+1, isNew: lv===0,
        title: `${WEAPON_NAMES[k]} Lv${lv+1}`,
        desc: WEAPON_DESCS[k][lv+1], color: WEAPON_COLORS[k] });
    }
  }
  // shuffle
  for (let i = opts.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [opts[i],opts[j]] = [opts[j],opts[i]];
  }
  const result = opts.slice(0, 3);

  // 武器アップグレードが3つに満たない場合はHP回復/攻撃力上昇で補填
  const atkPct = Math.round(gs.attackMult * 100);
  const specials = [
    { id: uid(), type: 'hpHeal', value: 5,
      title: 'HP回復', desc: `HP +5 回復（現在 ${gs.playerHP}/${PLAYER_MAX_HP}）`, color: '#44FF88' },
    { id: uid(), type: 'atkUp',
      title: '攻撃力上昇', desc: `全武器ダメージ +20%（現在 ${atkPct}%）`, color: '#FF8844' },
    { id: uid(), type: 'hpHeal', value: 10,
      title: 'HP大回復', desc: `HP +10 回復（最大 ${PLAYER_MAX_HP}）`, color: '#44FFAA' },
  ];
  let si = 0;
  while (result.length < 3 && si < specials.length) result.push(specials[si++]);
  return result;
}

// ============================================================
// EXPLOSION
// ============================================================
function explode(gs, x, y, exR, dmg, isLv5, atk = 1) {
  for (const e of gs.enemies) {
    const d = dist(x, y, e.x, e.y);
    if (d < exR) {
      e.hp -= dmg * atk * (1 - d/exR);
      if (e.hp <= 0) killEnemy(gs, e);
    }
  }
  for (const b of gs.bosses) {
    const d = dist(x, y, b.x, b.y);
    if (d < exR) b.hp -= dmg * atk * (1 - d/exR);
  }
  const exLife = isLv5 ? 1.0 : 0.5;
  gs.explosions.push({ id: uid(), x, y, maxR: exR, r: 0, life: exLife, maxLife: exLife, isLv5 });
  const pCount = isLv5 ? 20 : 8;
  for (let i = 0; i < pCount; i++) {
    const a  = Math.random()*Math.PI*2;
    const sp = isLv5 ? 150 + Math.random()*280 : 90 + Math.random()*160;
    const colors = isLv5
      ? ['#FF4400','#FF8800','#FFDD00','#FFFFFF','#FF2200']
      : ['#FF8844','#FFDD00'];
    gs.particles.push({ id: uid(), x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp,
      life: isLv5?1.0:0.6, maxLife: isLv5?1.0:0.6,
      color: colors[Math.floor(Math.random()*colors.length)],
      size: isLv5 ? 6 + Math.random()*6 : 5 });
  }
}

// ============================================================
// MAIN UPDATE FUNCTION
// ============================================================
function updateGame(gs, dt, aim) {
  if (gs.phase !== 'playing') return;

  gs.aimAngle = Math.atan2(aim.y - CY, aim.x - CX);
  gs.timeLeft -= dt;
  if (gs.timeLeft <= 0) { gs.phase = 'win'; return; }

  // --- BOSS SPAWN (4分=240秒経過, 8分=480秒経過) ---
  const elapsed = MATCH_TIME - gs.timeLeft;
  const bossSpawnAt = [240, 480];
  for (let i = 0; i < 2; i++) {
    if (!gs.bossSpawned[i] && elapsed >= bossSpawnAt[i]) {
      gs.bossSpawned[i] = true;
      const def = BOSS_DEFS[i + 1];
      const pos = spawnPos();
      const ang = Math.atan2(CY - pos.y, CX - pos.x) + (Math.random() - 0.5) * 0.8;
      gs.bosses.push({
        id: uid(), bossType: i + 1,
        x: pos.x, y: pos.y,
        vx: Math.cos(ang) * def.speed, vy: Math.sin(ang) * def.speed,
        hp: def.hp, maxHp: def.hp,
        size: def.size, color: def.color, outline: def.outline,
        dmg: def.dmg, sides: def.sides, rot: 0,
      });
    }
  }
  if (gs.invincibleTimer > 0) gs.invincibleTimer -= dt;

  // --- SPAWN ---
  const spawnInterval = Math.max(0.35, 2.5 - gs.level * 0.12);
  const spawnBatch    = Math.min(1 + Math.floor(gs.level * 0.28), 4);
  gs.spawnTimer += dt;
  while (gs.spawnTimer >= spawnInterval) {
    gs.spawnTimer -= spawnInterval;
    for (let i = 0; i < spawnBatch; i++) {
      const type = pickEnemyType(gs.level);
      const def  = ENEMY_DEFS[type];
      const pos  = spawnPos();
      gs.enemies.push({
        id: uid(), type, x: pos.x, y: pos.y,
        hp: def.hp, maxHp: def.hp,
        speed: def.speed * (1 + gs.level * 0.05),
        size: def.size, color: def.color, dmg: def.dmg,
      });
    }
  }
  // Cap enemies to avoid slowdown
  if (gs.enemies.length > 60) gs.enemies.splice(0, gs.enemies.length - 60);

  // --- MOVE BOSSES (追尾 + バウンド) ---
  for (const b of gs.bosses) {
    // プレイヤー方向へ緩やかに旋回
    const ta   = Math.atan2(CY - b.y, CX - b.x);
    const curA = Math.atan2(b.vy, b.vx);
    let da = ta - curA;
    while (da >  Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const turn = 1.2 * dt; // 旋回速度（小さいほど直進的）
    const newA = curA + clamp(da, -turn, turn);
    const spd  = Math.hypot(b.vx, b.vy);
    b.vx = Math.cos(newA) * spd;
    b.vy = Math.sin(newA) * spd;

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += 0.6 * dt;
    if (b.x < b.size)      { b.x = b.size;      b.vx =  Math.abs(b.vx); }
    if (b.x > SW - b.size) { b.x = SW - b.size; b.vx = -Math.abs(b.vx); }
    if (b.y < b.size)      { b.y = b.size;      b.vy =  Math.abs(b.vy); }
    if (b.y > SH - b.size) { b.y = SH - b.size; b.vy = -Math.abs(b.vy); }
    if (dist(b.x, b.y, CX, CY) < PLAYER_R + b.size * 0.7) {
      if (gs.invincibleTimer <= 0) {
        gs.playerHP -= b.dmg;
        gs.invincibleTimer = 0.8;
        for (let i = 0; i < 3; i++) {
          const pa = Math.random()*Math.PI*2;
          gs.particles.push({ id: uid(), x: CX, y: CY, vx: Math.cos(pa)*90, vy: Math.sin(pa)*90,
            life: 0.5, maxLife: 0.5, color: '#FF4444', size: 6 });
        }
        if (gs.playerHP <= 0) { gs.phase = 'gameover'; return; }
      }
    }
  }
  gs.bosses = gs.bosses.filter(b => b.hp > 0);

  // --- MOVE ENEMIES ---
  const deadEnemies = new Set();
  for (const e of gs.enemies) {
    const a = Math.atan2(CY - e.y, CX - e.x);
    e.x += Math.cos(a) * e.speed * dt;
    e.y += Math.sin(a) * e.speed * dt;
    if (dist(e.x, e.y, CX, CY) < PLAYER_R + e.size * 0.7) {
      deadEnemies.add(e.id);
      if (gs.invincibleTimer <= 0) {
        gs.playerHP -= e.dmg;
        gs.invincibleTimer = 0.6;
        for (let i = 0; i < 4; i++) {
          const pa = Math.random()*Math.PI*2;
          gs.particles.push({ id: uid(), x: CX, y: CY, vx: Math.cos(pa)*80, vy: Math.sin(pa)*80,
            life: 0.4, maxLife: 0.4, color: '#FF4444', size: 5 });
        }
        if (gs.playerHP <= 0) { gs.phase = 'gameover'; return; }
      }
    }
  }
  gs.enemies = gs.enemies.filter(e => !deadEnemies.has(e.id));

  // --- PISTOL ---
  const pCfg = PISTOL_CFG[gs.weapons.pistol];
  gs.pistolTimer += dt;
  if (gs.pistolTimer >= pCfg.rate) {
    gs.pistolTimer -= pCfg.rate;
    const base = gs.aimAngle;
    const pDmg = pCfg.dmg * gs.attackMult;
    if (pCfg.bullets === 1) {
      gs.bullets.push(makeBullet(CX, CY, base, pCfg.speed, pDmg));
    } else if (pCfg.bullets === 2) {
      gs.bullets.push(makeBullet(CX, CY, base - pCfg.spread, pCfg.speed, pDmg));
      gs.bullets.push(makeBullet(CX, CY, base + pCfg.spread, pCfg.speed, pDmg));
    } else { // 4
      const offs = [-pCfg.spread*1.5, -pCfg.spread*0.5, pCfg.spread*0.5, pCfg.spread*1.5];
      for (const off of offs) gs.bullets.push(makeBullet(CX, CY, base+off, pCfg.speed, pDmg));
    }
    if (gs.bullets.length > 60) gs.bullets.splice(0, gs.bullets.length - 60);
  }

  // --- ROCKET LAUNCHER ---
  if (gs.weapons.rocketLauncher > 0) {
    const rCfg = ROCKET_CFG[gs.weapons.rocketLauncher];
    gs.rocketTimer += dt;
    if (gs.rocketTimer >= rCfg.rate) {
      gs.rocketTimer -= rCfg.rate;
      for (let i = 0; i < rCfg.count; i++) {
        const off = (i - (rCfg.count-1)/2) * 0.2;
        const a   = gs.aimAngle + off;
        gs.rockets.push({
          id: uid(), x: CX, y: CY,
          vx: Math.cos(a)*rCfg.speed, vy: Math.sin(a)*rCfg.speed,
          exR: rCfg.exR, dmg: rCfg.dmg,
          homing: rCfg.homing, life: ROCKET_LIFETIME,
        });
      }
    }
  }

  // --- SLASH ---
  if (gs.weapons.slash > 0) {
    const slCfg = SLASH_CFG[gs.weapons.slash];
    gs.slashTimer += dt;
    if (gs.slashTimer >= slCfg.rate) {
      gs.slashTimer -= slCfg.rate;
      for (let i = 0; i < slCfg.count; i++) {
        const a = Math.random() * Math.PI * 2;
        gs.slashes.push({
          id: uid(), x: CX, y: CY,
          vx: Math.cos(a) * slCfg.speed, vy: Math.sin(a) * slCfg.speed,
          size: slCfg.size, dmg: slCfg.dmg * gs.attackMult,
          life: 1.3, maxLife: 1.3, hitIds: new Set(),
        });
      }
    }
  }

  // --- BEAM SABER ---
  if (gs.weapons.beamSaber > 0) {
    const sCfg = SABER_CFG[gs.weapons.beamSaber];
    const isLv5 = gs.weapons.beamSaber >= 5;
    gs.saberAngle += sCfg.rotSpeed * dt;
    for (let si = 0; si < sCfg.count; si++) {
      const sa = gs.saberAngle + (si / sCfg.count) * Math.PI * 2;
      const sx = CX + Math.cos(sa) * sCfg.radius;
      const sy = CY + Math.sin(sa) * sCfg.radius;
      for (const e of gs.enemies) {
        if (e.hp > 0 && dist(sx, sy, e.x, e.y) < sCfg.size + e.size) {
          e.hp -= (isLv5 ? 20 : 14) * dt * gs.attackMult;
          if (e.hp <= 0) killEnemy(gs, e);
        }
      }
      for (const b of gs.bosses) {
        if (b.hp > 0 && dist(sx, sy, b.x, b.y) < sCfg.size + b.size) {
          b.hp -= (isLv5 ? 20 : 14) * dt * gs.attackMult;
        }
      }
    }
    gs.bosses = gs.bosses.filter(b => b.hp > 0);
    gs.enemies = gs.enemies.filter(e => e.hp > 0);
    if (gs.phase !== 'playing') return;
  }

  // --- LASER BEAM ---
  if (gs.weapons.laserBeam > 0) {
    const lCfg  = LASER_CFG[gs.weapons.laserBeam];
    const lDmg  = lCfg.dmg * dt * gs.attackMult;
    const halfW = lCfg.width / 2;
    const laserAngles = [gs.aimAngle];
    if (lCfg.forks >= 3) { laserAngles.push(gs.aimAngle+0.35); laserAngles.push(gs.aimAngle-0.35); }
    if (lCfg.forks >= 5) { laserAngles.push(gs.aimAngle+0.70); laserAngles.push(gs.aimAngle-0.70); }
    for (const e of gs.enemies) {
      if (e.hp <= 0) continue;
      let hit = false;
      for (const la of laserAngles) {
        const dx = e.x - CX, dy = e.y - CY;
        const lx = Math.cos(la), ly = Math.sin(la);
        if (dx*lx + dy*ly < 0) continue;
        const perp = Math.abs(dx*ly - dy*lx);
        if (perp < halfW + e.size) { hit = true; break; }
      }
      if (hit) {
        e.hp -= lDmg;
        if (e.hp <= 0) killEnemy(gs, e);
      }
    }
    for (const b of gs.bosses) {
      if (b.hp <= 0) continue;
      let hit = false;
      for (const la of laserAngles) {
        const dx = b.x - CX, dy = b.y - CY;
        const lx = Math.cos(la), ly = Math.sin(la);
        if (dx*lx + dy*ly < 0) continue;
        if (Math.abs(dx*ly - dy*lx) < halfW + b.size) { hit = true; break; }
      }
      if (hit) b.hp -= lDmg;
    }
    gs.bosses = gs.bosses.filter(b => b.hp > 0);
    gs.enemies = gs.enemies.filter(e => e.hp > 0);
    if (gs.phase !== 'playing') return;
  }

  // --- MOVE BULLETS ---
  const deadBullets = new Set();
  for (const b of gs.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -60 || b.x > SW+60 || b.y < -60 || b.y > SH+60) {
      deadBullets.add(b.id); continue;
    }
    const isLv5b = gs.weapons.pistol >= 5;
    let hitBoss = false;
    for (const e of gs.enemies) {
      if (e.hp > 0 && dist2(b.x, b.y, e.x, e.y) < e.size*e.size) {
        e.hp -= b.dmg;
        deadBullets.add(b.id);
        for (let i = 0; i < 3; i++) {
          const pa = Math.random()*Math.PI*2;
          gs.particles.push({ id: uid(), x: b.x, y: b.y, vx: Math.cos(pa)*50, vy: Math.sin(pa)*50,
            life: 0.3, maxLife: 0.3, color: isLv5b?'#FFFF44':'#FFFFFF', size: 3 });
        }
        if (e.hp <= 0) killEnemy(gs, e);
        hitBoss = true; break;
      }
    }
    if (!hitBoss && !deadBullets.has(b.id)) {
      for (const boss of gs.bosses) {
        if (boss.hp > 0 && dist2(b.x, b.y, boss.x, boss.y) < boss.size*boss.size) {
          boss.hp -= b.dmg;
          deadBullets.add(b.id);
          for (let i = 0; i < 3; i++) {
            const pa = Math.random()*Math.PI*2;
            gs.particles.push({ id: uid(), x: b.x, y: b.y, vx: Math.cos(pa)*50, vy: Math.sin(pa)*50,
              life: 0.3, maxLife: 0.3, color: boss.outline, size: 4 });
          }
          break;
        }
      }
    }
  }
  gs.bullets  = gs.bullets.filter(b => !deadBullets.has(b.id));
  gs.bosses   = gs.bosses.filter(b => b.hp > 0);
  gs.enemies  = gs.enemies.filter(e => e.hp > 0);
  if (gs.phase !== 'playing') return;

  // --- MOVE ROCKETS ---
  const deadRockets = new Set();
  const isRktLv5 = gs.weapons.rocketLauncher >= 5;
  for (const r of gs.rockets) {
    if (r.homing && (gs.enemies.length > 0 || gs.bosses.length > 0)) {
      let nearest = null, nd = Infinity;
      for (const e of gs.enemies) {
        const d = dist2(r.x, r.y, e.x, e.y);
        if (d < nd) { nd = d; nearest = e; }
      }
      for (const b of gs.bosses) {
        const d = dist2(r.x, r.y, b.x, b.y);
        if (d < nd) { nd = d; nearest = b; }
      }
      if (nearest) {
        const ta   = Math.atan2(nearest.y - r.y, nearest.x - r.x);
        const curA = Math.atan2(r.vy, r.vx);
        let da = ta - curA;
        while (da > Math.PI)  da -= Math.PI*2;
        while (da < -Math.PI) da += Math.PI*2;
        const turn = 3.0 * dt;
        const newA = curA + clamp(da, -turn, turn);
        const spd  = Math.hypot(r.vx, r.vy);
        r.vx = Math.cos(newA) * spd;
        r.vy = Math.sin(newA) * spd;
      }
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.life -= dt;
    if (r.life <= 0 || r.x < -120 || r.x > SW+120 || r.y < -120 || r.y > SH+120) {
      deadRockets.add(r.id);
      explode(gs, r.x, r.y, r.exR, r.dmg, isRktLv5);
      continue;
    }
    for (const e of gs.enemies) {
      if (e.hp > 0 && dist2(r.x, r.y, e.x, e.y) < (e.size+24)**2) {
        deadRockets.add(r.id);
        explode(gs, r.x, r.y, r.exR, r.dmg, isRktLv5, gs.attackMult);
        break;
      }
    }
  }
  gs.rockets = gs.rockets.filter(r => !deadRockets.has(r.id));
  gs.enemies = gs.enemies.filter(e => e.hp > 0);

  // --- MOVE SLASHES ---
  const deadSlashes = new Set();
  const isSlashLv5 = gs.weapons.slash >= 5;
  for (const s of gs.slashes) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0 || s.x < -100 || s.x > SW+100 || s.y < -100 || s.y > SH+100) {
      deadSlashes.add(s.id); continue;
    }
    for (const e of gs.enemies) {
      if (e.hp > 0 && !s.hitIds.has(e.id) && dist2(s.x, s.y, e.x, e.y) < (s.size + e.size) ** 2) {
        s.hitIds.add(e.id);
        e.hp -= s.dmg;
        for (let i = 0; i < 3; i++) {
          const pa = Math.random() * Math.PI * 2;
          gs.particles.push({ id: uid(), x: e.x, y: e.y,
            vx: Math.cos(pa)*70, vy: Math.sin(pa)*70,
            life: 0.3, maxLife: 0.3,
            color: isSlashLv5 ? '#AAFFFF' : '#FFFFFF', size: 3 });
        }
        if (e.hp <= 0) killEnemy(gs, e);
      }
    }
    for (const b of gs.bosses) {
      if (b.hp > 0 && !s.hitIds.has(b.id) && dist2(s.x, s.y, b.x, b.y) < (s.size + b.size) ** 2) {
        s.hitIds.add(b.id);
        b.hp -= s.dmg;
        for (let i = 0; i < 3; i++) {
          const pa = Math.random() * Math.PI * 2;
          gs.particles.push({ id: uid(), x: b.x, y: b.y,
            vx: Math.cos(pa)*70, vy: Math.sin(pa)*70,
            life: 0.3, maxLife: 0.3, color: b.outline, size: 4 });
        }
      }
    }
  }
  gs.slashes = gs.slashes.filter(s => !deadSlashes.has(s.id));
  gs.bosses   = gs.bosses.filter(b => b.hp > 0);
  gs.enemies  = gs.enemies.filter(e => e.hp > 0);
  if (gs.phase !== 'playing') return;

  // --- PARTICLES ---
  for (const p of gs.particles) {
    p.x   += p.vx * dt;
    p.y   += p.vy * dt;
    p.vx  *= 0.93;
    p.vy  *= 0.93;
    p.life -= dt;
  }
  gs.particles = gs.particles.filter(p => p.life > 0);
  if (gs.particles.length > 70) gs.particles.splice(0, gs.particles.length - 70);

  // --- EXPLOSIONS ---
  for (const ex of gs.explosions) ex.life -= dt;
  gs.explosions = gs.explosions.filter(ex => ex.life > 0);
}

// ============================================================
// RENDER: GRID
// ============================================================
const GridLines = React.memo(function GridLines() {
  const lines = [];
  const step = 60;
  for (let x = step; x < SW; x += step)
    lines.push(<Line key={`v${x}`} x1={x} y1={0} x2={x} y2={SH} stroke="rgba(100,160,255,0.06)" strokeWidth={1} />);
  for (let y = step; y < SH; y += step)
    lines.push(<Line key={`h${y}`} x1={0} y1={y} x2={SW} y2={y} stroke="rgba(100,160,255,0.06)" strokeWidth={1} />);
  return <G>{lines}</G>;
});

// ============================================================
// RENDER: PLAYER
// ============================================================
function PlayerShape({ aimAngle, isHit, pistolLv5 }) {
  // --- 胴体: 丸みのある10角形 ---
  const bodyR = 30;
  const sides = 10;
  const bodyPts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    bodyPts.push(`${CX + Math.cos(a) * bodyR},${CY + Math.sin(a) * bodyR}`);
  }

  // --- 照準三角形: aimAngle方向に三角形 ---
  const triBase   = bodyR + 4;   // 胴体端からの距離
  const triTip    = triBase + 22; // 三角形の高さ
  const triHalfW  = 12;           // 三角形の半幅
  const perp = aimAngle + Math.PI / 2;
  const tipX = CX + Math.cos(aimAngle) * triTip;
  const tipY = CY + Math.sin(aimAngle) * triTip;
  const b1X  = CX + Math.cos(aimAngle) * triBase + Math.cos(perp) * triHalfW;
  const b1Y  = CY + Math.sin(aimAngle) * triBase + Math.sin(perp) * triHalfW;
  const b2X  = CX + Math.cos(aimAngle) * triBase - Math.cos(perp) * triHalfW;
  const b2Y  = CY + Math.sin(aimAngle) * triBase - Math.sin(perp) * triHalfW;

  const bodyColor = isHit ? '#FF6644' : '#1ABFEE';
  const glowColor = pistolLv5 ? '#AAFFFF' : '#33BBFF';
  const triColor  = pistolLv5 ? '#CCFFFF' : '#FFFFFF';

  return (
    <G>
      {/* Lv5グロー */}
      {pistolLv5 && <Circle cx={CX} cy={CY} r={bodyR + 14} fill="rgba(100,220,255,0.10)" />}
      {/* 胴体 */}
      <Polygon
        points={bodyPts.join(' ')}
        fill={bodyColor}
        stroke={glowColor}
        strokeWidth={pistolLv5 ? 3 : 2}
      />
      {/* 照準三角形 */}
      <Polygon
        points={`${tipX},${tipY} ${b1X},${b1Y} ${b2X},${b2Y}`}
        fill={triColor}
        stroke={glowColor}
        strokeWidth={1.5}
      />
    </G>
  );
}

// ============================================================
// RENDER: ENEMIES
// ============================================================
function BossShape({ b }) {
  const hpPct = Math.max(0, b.hp / b.maxHp);
  const barW  = b.size * 2.6;
  const pts   = polyPoints(b.x, b.y, b.size,       b.sides, b.rot);
  const ptsIn = polyPoints(b.x, b.y, b.size * 0.55, b.sides, b.rot + Math.PI / b.sides);
  return (
    <G>
      {/* 外側グロー */}
      <Polygon points={polyPoints(b.x, b.y, b.size * 1.18, b.sides, b.rot)}
        fill="none" stroke={b.outline} strokeWidth={4} opacity={0.35} />
      {/* 本体 */}
      <Polygon points={pts} fill={b.color} fillOpacity={0.85} stroke={b.outline} strokeWidth={2.5} />
      {/* 内側紋様 */}
      <Polygon points={ptsIn} fill="none" stroke={b.outline} strokeWidth={1.5} opacity={0.6} />
      {/* HPバー背景 */}
      <Rect x={b.x - barW/2} y={b.y - b.size - 16} width={barW} height={9} fill="#222" rx={4} />
      {/* HPバー */}
      <Rect x={b.x - barW/2} y={b.y - b.size - 16} width={barW * hpPct} height={9} fill={b.outline} rx={4} />
    </G>
  );
}

function EnemyShape({ e }) {
  const { x, y, type, size, color, hp, maxHp } = e;
  if (type === 'square') {
    return (
      <G>
        <Rect x={x-size} y={y-size} width={size*2} height={size*2}
          fill={color} stroke="#FF8888" strokeWidth={1.5} rx={3}
          transform={`rotate(30,${x},${y})`} />
      </G>
    );
  }
  if (type === 'diamond') {
    const s = size * 1.3;
    return <Polygon points={`${x},${y-s} ${x+s},${y} ${x},${y+s} ${x-s},${y}`} fill={color} stroke="#FFCC44" strokeWidth={1.5} />;
  }
  // hexagon
  return (
    <G>
      <Polygon points={hexPoints(x, y, size)} fill={color} stroke="#CC88FF" strokeWidth={2} />
      <Rect x={x-size} y={y-size-9} width={size*2} height={5} fill="#333" rx={2} />
      <Rect x={x-size} y={y-size-9} width={Math.max(0, size*2*(hp/maxHp))} height={5} fill="#CC66FF" rx={2} />
    </G>
  );
}

// ============================================================
// RENDER: BULLET
// ============================================================
function BulletShape({ b, isLv5 }) {
  return (
    <G>
      {isLv5 && <Circle cx={b.x} cy={b.y} r={8} fill="rgba(255,255,80,0.25)" />}
      <Circle cx={b.x} cy={b.y} r={isLv5 ? 5 : 4} fill={isLv5 ? '#FFFF55' : '#FFFFFF'} />
    </G>
  );
}

// ============================================================
// RENDER: ROCKET
// ============================================================
function RocketShape({ r, isLv5 }) {
  const a = Math.atan2(r.vy, r.vx) * 180 / Math.PI;
  return (
    <G transform={`rotate(${a},${r.x},${r.y})`}>
      {/* 外側グロー */}
      <Ellipse cx={r.x}    cy={r.y} rx={isLv5?60:42} ry={isLv5?30:21} fill={isLv5?'rgba(255,60,0,0.2)':'rgba(255,120,0,0.15)'} />
      {/* 本体 */}
      <Ellipse cx={r.x}    cy={r.y} rx={33} ry={15} fill={isLv5?'#FF3300':'#FF4400'} />
      {/* 炎 */}
      <Ellipse cx={r.x-21} cy={r.y} rx={15} ry={9}  fill="#FFAA00" />
      {/* 先端ハイライト */}
      <Ellipse cx={r.x+18} cy={r.y} rx={8}  ry={5}  fill={isLv5?'#FF8866':'#FF6644'} />
    </G>
  );
}

// ============================================================
// RENDER: BEAM SABER (刀形状)
// ============================================================
function BeamSaberShape({ gs }) {
  const lv = gs.weapons.beamSaber;
  if (lv === 0) return null;
  const cfg   = SABER_CFG[lv];
  const isLv5 = lv >= 5;

  // 刀の各部寸法
  const bLen = cfg.size * 2;          // 刃の長さ
  const hLen = Math.round(cfg.size * 0.6); // 柄の長さ
  const bW   = 8;                     // 刃の付け根の幅
  const gH   = 18;                    // 鍔の高さ
  const gW   = 5;                     // 鍔の厚み

  const bladeColor = isLv5 ? '#00FFFF' : '#88FFEE';
  const edgeColor  = isLv5 ? '#FFFFFF' : '#DDFFF8';
  const guardColor = isLv5 ? '#FFD700' : '#BBBBFF';
  const glowColor  = isLv5 ? 'rgba(0,255,255,0.35)' : 'rgba(136,255,238,0.2)';

  // 刃ポリゴン（ローカル座標: +x方向が刃先）
  const bladePoints = `0,${-bW / 2} ${bLen * 0.88},${-2} ${bLen},0 ${bLen * 0.88},2 0,${bW / 2}`;
  const glowPoints  = `0,${-bW / 2 - 5} ${bLen * 0.88},${-5} ${bLen},0 ${bLen * 0.88},5 0,${bW / 2 + 5}`;

  const items = [];
  for (let i = 0; i < cfg.count; i++) {
    const a   = gs.saberAngle + (i / cfg.count) * Math.PI * 2;
    const sx  = CX + Math.cos(a) * cfg.radius;
    const sy  = CY + Math.sin(a) * cfg.radius;
    // 刃先がキャラクターから外側（放射方向）を向く
    const deg = a * 180 / Math.PI;

    items.push(
      <G key={i} transform={`translate(${sx},${sy}) rotate(${deg})`}>
        {/* 発光エフェクト (Lv5) */}
        {isLv5 && <Polygon points={glowPoints} fill={glowColor} />}
        {/* 刃 */}
        <Polygon points={bladePoints} fill={bladeColor} />
        {/* 刃文（峰に沿うハイライト線） */}
        <Line x1={0} y1={-bW / 2} x2={bLen * 0.95} y2={-1} stroke={edgeColor} strokeWidth={1.5} />
        {/* 鍔 (tsuba) */}
        <Rect x={-gW / 2} y={-gH / 2} width={gW} height={gH} fill={guardColor} rx={2} />
        {/* 柄 (handle) */}
        <Rect x={-hLen} y={-3} width={hLen - gW / 2} height={6} fill="#553311" rx={2} />
        {/* 柄巻き線 */}
        <Line x1={-hLen * 0.3} y1={-3} x2={-hLen * 0.3} y2={3} stroke="#886633" strokeWidth={1.5} />
        <Line x1={-hLen * 0.6} y1={-3} x2={-hLen * 0.6} y2={3} stroke="#886633" strokeWidth={1.5} />
      </G>
    );
  }
  return <G>{items}</G>;
}

// ============================================================
// RENDER: LASER BEAM
// ============================================================
function LaserShape({ gs }) {
  const lv = gs.weapons.laserBeam;
  if (lv === 0) return null;
  const cfg   = LASER_CFG[lv];
  const isLv5 = lv >= 5;
  const color = isLv5 ? '#FF00FF' : '#FF44FF';
  const glow  = isLv5 ? 'rgba(255,0,255,0.18)' : 'rgba(255,68,255,0.12)';
  const len   = Math.max(SW, SH) * 1.5;
  const angles = [gs.aimAngle];
  if (cfg.forks >= 3) { angles.push(gs.aimAngle+0.35); angles.push(gs.aimAngle-0.35); }
  if (cfg.forks >= 5) { angles.push(gs.aimAngle+0.70); angles.push(gs.aimAngle-0.70); }
  return (
    <G>
      {angles.map((la, i) => {
        const ex = CX + Math.cos(la)*len;
        const ey = CY + Math.sin(la)*len;
        return (
          <G key={i}>
            <Line x1={CX} y1={CY} x2={ex} y2={ey} stroke={glow} strokeWidth={cfg.width+14} strokeLinecap="round" />
            <Line x1={CX} y1={CY} x2={ex} y2={ey} stroke={color} strokeWidth={cfg.width} strokeLinecap="round" />
          </G>
        );
      })}
    </G>
  );
}

// ============================================================
// RENDER: SLASH
// ============================================================
function SlashShape({ s, isLv5 }) {
  // ローカル座標系: 先端は(-len,0)と(len,0)、ローカル-y方向が進行方向(外側)
  const angle = Math.atan2(s.vy, s.vx);
  const deg   = angle * 180 / Math.PI;
  const len   = s.size * 1.6;
  const R_out = s.size * 2.0; // 外側弧の半径（大きく曲がる）
  const R_in  = s.size * 6.0; // 内側弧の半径（ほぼ平ら）
  // M 左端 → 外側弧(sweep=0, CCW, 上＝外側へ出る) → 右端
  // → 内側弧(sweep=1, CW, 上＝外側へ浅く戻る) → 閉じる
  const d = `M ${-len},0 A ${R_out},${R_out} 0 0,0 ${len},0 A ${R_in},${R_in} 0 0,1 ${-len},0 Z`;

  const op     = s.life / s.maxLife;
  const fill   = isLv5 ? 'rgba(180,240,255,0.88)' : 'rgba(140,220,255,0.78)';
  const stroke = isLv5 ? '#FFFFFF' : '#AAEEFF';

  return (
    <G opacity={op} transform={`translate(${s.x},${s.y}) rotate(${deg - 90})`}>
      {isLv5 && <Path d={d} fill="none" stroke="rgba(100,220,255,0.5)" strokeWidth={12} />}
      <Path d={d} fill={fill} stroke={stroke} strokeWidth={isLv5 ? 2.5 : 1.5} />
    </G>
  );
}

// ============================================================
// RENDER: EXPLOSION
// ============================================================
function ExplosionShape({ ex }) {
  const p = ex.life / ex.maxLife;
  const r = ex.maxR * (1 - p);
  if (ex.isLv5) {
    return (
      <G>
        <Circle cx={ex.x} cy={ex.y} r={r}      fill={`rgba(255,40,0,${p*0.45})`} />
        <Circle cx={ex.x} cy={ex.y} r={r*0.5}  fill={`rgba(255,220,60,${p*0.65})`} />
      </G>
    );
  }
  return <Circle cx={ex.x} cy={ex.y} r={r} fill={`rgba(255,140,20,${p*0.5})`} />;
}

// ============================================================
// RENDER: PARTICLES (全パーティクルを1コンポーネントで描画)
// ============================================================
function AllParticles({ particles }) {
  return (
    <G>
      {particles.map((p, i) => {
        const a = p.life / p.maxLife;
        return <Circle key={i} cx={p.x} cy={p.y} r={Math.max(0.1, p.size * a)} fill={p.color} opacity={a} />;
      })}
    </G>
  );
}

// ============================================================
// RENDER: BULLETS (全弾丸を1コンポーネントで描画)
// ============================================================
function AllBullets({ bullets, isLv5 }) {
  return (
    <G>
      {bullets.map((b, i) => (
        <Circle key={i} cx={b.x} cy={b.y} r={isLv5 ? 5 : 4}
          fill={isLv5 ? '#FFFF55' : '#FFFFFF'} />
      ))}
    </G>
  );
}

// ============================================================
// HUD
// ============================================================
function HUD({ gs }) {
  const { playerHP, level, killsInLevel, timeLeft, weapons } = gs;
  const hpPct   = playerHP / PLAYER_MAX_HP;
  const killPct = killsInLevel / gs.killsNeeded;
  const mins    = Math.floor(timeLeft / 60);
  const secs    = Math.floor(timeLeft % 60);
  const hpColor = hpPct > 0.5 ? '#44FF44' : hpPct > 0.25 ? '#FFAA00' : '#FF4444';
  return (
    <View style={styles.hud} pointerEvents="none">
      {/* HP bar */}
      <View style={styles.hpRow}>
        <Text style={styles.hudLabel}>HP</Text>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${hpPct*100}%`, backgroundColor: hpColor }]} />
        </View>
        <Text style={styles.hudSmall}>{playerHP}/{PLAYER_MAX_HP}</Text>
      </View>
      {/* Kill progress */}
      <View style={styles.killRow}>
        <Text style={styles.hudLabel}>EXP</Text>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${killPct*100}%`, backgroundColor: '#FFDD00' }]} />
        </View>
        <Text style={styles.hudSmall}>{killsInLevel}/{gs.killsNeeded}</Text>
      </View>
      {/* Top right */}
      <View style={styles.topRight}>
        <Text style={styles.timerTxt}>{mins}:{String(secs).padStart(2,'0')}</Text>
        <Text style={styles.levelTxt}>Lv.{level}</Text>
        <Text style={styles.killsTxt}>KILL {gs.kills}</Text>
      </View>
      {/* Weapon badges */}
      <View style={styles.weaponRow}>
        {Object.entries(weapons).map(([k, lv]) => lv > 0 && (
          <View key={k} style={[styles.badge, { borderColor: WEAPON_COLORS[k] }]}>
            <Text style={[styles.badgeTxt, { color: WEAPON_COLORS[k] }]}>
              {WEAPON_NAMES[k].slice(0,2)} L{lv}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ============================================================
// LEVEL UP SCREEN
// ============================================================
function LevelUpScreen({ choices, level, onChoose }) {
  return (
    <View style={styles.overlay}>
      <View style={styles.luBox}>
        <Text style={styles.luTitle}>LEVEL UP!</Text>
        <Text style={styles.luSub}>レベル {level} に到達！</Text>
        <Text style={styles.luSub2}>アップグレードを選択</Text>
        {choices.map(c => (
          <TouchableOpacity key={c.id} style={[styles.upgradeBtn, { borderColor: c.color }]} onPress={() => onChoose(c)}>
            {c.isNew && <Text style={[styles.newTag, { color: c.color }]}>✦ NEW ✦</Text>}
            <Text style={[styles.upgTitle, { color: c.color }]}>{c.title}</Text>
            <Text style={styles.upgDesc}>{c.desc}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ============================================================
// END SCREEN
// ============================================================
function EndScreen({ phase, kills, level, onRestart }) {
  const win = phase === 'win';
  return (
    <View style={styles.overlay}>
      <View style={styles.endBox}>
        <Text style={[styles.endTitle, { color: win ? '#FFDD00' : '#FF4444' }]}>
          {win ? '🎉 CLEAR!' : 'GAME OVER'}
        </Text>
        <Text style={styles.endStat}>撃破数: {kills}</Text>
        <Text style={styles.endStat}>最終レベル: {level}</Text>
        <TouchableOpacity style={styles.restartBtn} onPress={onRestart}>
          <Text style={styles.restartTxt}>もう一度</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ============================================================
// START SCREEN
// ============================================================
function StartScreen({ onStart }) {
  return (
    <View style={[styles.overlay, { backgroundColor: '#080815' }]}>
      <Text style={styles.gameTitle}>TOWER{'\n'}DEFENSE</Text>
      <Text style={styles.gameSub}>生存時間: 5分</Text>
      <Text style={styles.gameInst}>画面をタップして照準・発射方向を指定</Text>
      <TouchableOpacity style={styles.startBtn} onPress={onStart}>
        <Text style={styles.startTxt}>スタート</Text>
      </TouchableOpacity>
    </View>
  );
}

// ============================================================
// MAIN APP
// ============================================================
export default function App() {
  const gsRef       = useRef(initGS());
  const aimRef      = useRef({ x: CX, y: CY - 100 });
  const rafRef      = useRef(null);
  const lastTimeRef = useRef(null);
  const joyRef      = useRef({ dx: 0, dy: 0 }); // joystick stick offset
  const svgRef      = useRef(null); // SVG要素の参照（Web座標計算用）
  const [phase, setPhase] = useState('start');
  // tick just forces re-render each frame
  const [, setTick] = useState(0);

  const stopLoop = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
  }, []);

  const startLoop = useCallback(() => {
    stopLoop();
    lastTimeRef.current = Date.now();
    let renderSkip = 0;
    const loop = () => {
      const now = Date.now();
      const dt  = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;
      const gs  = gsRef.current;
      updateGame(gs, dt, aimRef.current);
      if (gs.phase !== 'playing') {
        setPhase(gs.phase);
        return;
      }
      // 物理60fps、描画30fps（1フレームおきにReact再レンダリング）
      renderSkip++;
      if (renderSkip >= 2) { renderSkip = 0; setTick(t => t + 1); }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [stopLoop]);

  const handleStart = useCallback(() => {
    gsRef.current = initGS();
    gsRef.current.phase = 'playing';
    setPhase('playing');
    startLoop();
  }, [startLoop]);

  const handleChoose = useCallback((choice) => {
    const gs = gsRef.current;
    if (choice.type === 'hpHeal') {
      gs.playerHP = Math.min(gs.playerHP + choice.value, PLAYER_MAX_HP);
    } else if (choice.type === 'atkUp') {
      gs.attackMult = Math.round((gs.attackMult + 0.2) * 10) / 10;
    } else {
      gs.weapons[choice.weapon]++;
    }
    gs.phase = 'playing';
    setPhase('playing');
    startLoop();
  }, [startLoop]);

  const handleRestart = useCallback(() => {
    stopLoop();
    setPhase('start');
  }, [stopLoop]);

  // 座標→エイム更新（ネイティブ・Web共通ロジック）
  const applyCoords = useCallback((lx, ly) => {
    const dx   = lx - JOY_X;
    const dy   = ly - JOY_Y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < JOY_BASE_R + 100) {
      const clamp = Math.min(dist, JOY_MAX_DRAG);
      const ndx   = dist > 2 ? (dx / dist) * clamp : 0;
      const ndy   = dist > 2 ? (dy / dist) * clamp : 0;
      joyRef.current = { dx: ndx, dy: ndy };
      if (dist > 4) {
        aimRef.current = {
          x: CX + (ndx / JOY_MAX_DRAG) * 220,
          y: CY + (ndy / JOY_MAX_DRAG) * 220,
        };
      }
    } else {
      aimRef.current = { x: lx, y: ly };
    }
  }, []);

  // ネイティブ用タッチハンドラ
  const handleTouch = useCallback((e) => {
    const { locationX, locationY } = e.nativeEvent;
    applyCoords(locationX, locationY);
  }, [applyCoords]);

  const handleTouchEnd = useCallback(() => {
    joyRef.current = { dx: 0, dy: 0 };
  }, []);

  // Web用: documentレベルでマウス・タッチを捕捉してエイム制御
  useEffect(() => {
    if (Platform.OS !== 'web' || phase !== 'playing') return;

    const getSVGXY = (e) => {
      const svgEl = document.querySelector('svg');
      const rect  = svgEl ? svgEl.getBoundingClientRect() : { left: 0, top: 0 };
      if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
      }
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onDown      = (e) => { const { x, y } = getSVGXY(e); applyCoords(x, y); };
    const onMove      = (e) => { if (e.buttons > 0) { const { x, y } = getSVGXY(e); applyCoords(x, y); } };
    const onTouchMove = (e) => { e.preventDefault(); const { x, y } = getSVGXY(e); applyCoords(x, y); };
    const onUp        = () => { joyRef.current = { dx: 0, dy: 0 }; };

    document.addEventListener('mousedown',  onDown);
    document.addEventListener('mousemove',  onMove);
    document.addEventListener('mouseup',    onUp);
    document.addEventListener('touchstart', onDown,      { passive: true });
    document.addEventListener('touchmove',  onTouchMove, { passive: false });
    document.addEventListener('touchend',   onUp);

    return () => {
      document.removeEventListener('mousedown',  onDown);
      document.removeEventListener('mousemove',  onMove);
      document.removeEventListener('mouseup',    onUp);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('touchmove',  onTouchMove);
      document.removeEventListener('touchend',   onUp);
    };
  }, [phase, applyCoords]);

  const gs = gsRef.current;

  if (phase === 'start') return <StartScreen onStart={handleStart} />;

  const pLv5  = gs.weapons.pistol >= 5;
  const rLv5  = gs.weapons.rocketLauncher >= 5;
  const slLv5 = gs.weapons.slash >= 5;

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <Svg
        width={SW} height={SH}
        onStartShouldSetResponder={() => true}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
        onResponderRelease={handleTouchEnd}
      >
        {/* BG */}
        <Rect x={0} y={0} width={SW} height={SH} fill="#080815" />
        <GridLines />

        {/* Laser (draw below enemies) */}
        <LaserShape gs={gs} />

        {/* Explosions */}
        {gs.explosions.map(ex => <ExplosionShape key={ex.id} ex={ex} />)}

        {/* Slashes */}
        {gs.slashes.map(s => <SlashShape key={s.id} s={s} isLv5={slLv5} />)}

        {/* Enemies */}
        {gs.enemies.map(e => <EnemyShape key={e.id} e={e} />)}

        {/* Bosses */}
        {gs.bosses.map(b => <BossShape key={b.id} b={b} />)}

        {/* Bullets */}
        <AllBullets bullets={gs.bullets} isLv5={pLv5} />

        {/* Rockets */}
        {gs.rockets.map(r => <RocketShape key={r.id} r={r} isLv5={rLv5} />)}

        {/* Beam Saber */}
        <BeamSaberShape gs={gs} />

        {/* Particles */}
        <AllParticles particles={gs.particles} />

        {/* Player */}
        <PlayerShape aimAngle={gs.aimAngle} isHit={gs.invincibleTimer > 0} pistolLv5={pLv5} />

        {/* Aim indicator: PlayerShape内の三角形で代替 */}

        {/* Virtual Joystick */}
        <Circle
          cx={JOY_X} cy={JOY_Y} r={JOY_BASE_R}
          fill="rgba(255,255,255,0.06)"
          stroke="rgba(255,255,255,0.20)"
          strokeWidth={2}
        />
        <Circle
          cx={JOY_X + joyRef.current.dx}
          cy={JOY_Y + joyRef.current.dy}
          r={JOY_STICK_R}
          fill="rgba(255,255,255,0.18)"
          stroke="rgba(255,255,255,0.40)"
          strokeWidth={2}
        />
      </Svg>

      {/* HUD (React Native views on top) */}
      <HUD gs={gs} />

      {/* Level Up */}
      {phase === 'levelup' && (
        <LevelUpScreen choices={gs.levelUpChoices} level={gs.level} onChoose={handleChoose} />
      )}

      {/* End */}
      {(phase === 'gameover' || phase === 'win') && (
        <EndScreen phase={phase} kills={gs.kills} level={gs.level} onRestart={handleRestart} />
      )}
    </View>
  );
}

// ============================================================
// STYLES
// ============================================================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080815' },

  // HUD
  hud:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  hpRow:    { position: 'absolute', top: 48, left: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  killRow:  { position: 'absolute', top: 72, left: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  hudLabel: { color: '#FFFFFF', fontSize: 11, fontWeight: 'bold', width: 28 },
  hudSmall: { color: '#AAAAAA', fontSize: 10, marginLeft: 4 },
  barBg:    { width: 110, height: 9, backgroundColor: '#2a2a3a', borderRadius: 5, overflow: 'hidden' },
  barFill:  { height: '100%', borderRadius: 5 },
  topRight: { position: 'absolute', top: 44, right: 16, alignItems: 'flex-end', gap: 2 },
  timerTxt: { color: '#FFFFFF', fontSize: 22, fontWeight: 'bold' },
  levelTxt: { color: '#FFDD00', fontSize: 14, fontWeight: 'bold' },
  killsTxt: { color: '#AAAAAA', fontSize: 12 },
  weaponRow:{ position: 'absolute', bottom: 40, left: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge:    { borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(0,0,0,0.5)' },
  badgeTxt: { fontSize: 10, fontWeight: 'bold' },

  // Overlay
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
             justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.75)' },

  // Level up
  luBox:     { backgroundColor: '#0d0d22', borderRadius: 18, padding: 24, width: SW * 0.86,
               borderWidth: 1, borderColor: '#334466' },
  luTitle:   { color: '#FFDD00', fontSize: 34, fontWeight: 'bold', textAlign: 'center' },
  luSub:     { color: '#CCCCCC', fontSize: 15, textAlign: 'center', marginTop: 4 },
  luSub2:    { color: '#888888', fontSize: 13, textAlign: 'center', marginBottom: 18 },
  upgradeBtn:{ borderWidth: 2, borderRadius: 14, padding: 16, marginBottom: 12, backgroundColor: 'rgba(0,0,0,0.4)' },
  newTag:    { fontSize: 11, fontWeight: 'bold', marginBottom: 4 },
  upgTitle:  { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  upgDesc:   { color: '#CCCCCC', fontSize: 13 },

  // End screen
  endBox:    { backgroundColor: '#0d0d22', borderRadius: 18, padding: 36, width: SW * 0.78,
               alignItems: 'center', borderWidth: 1, borderColor: '#334466' },
  endTitle:  { fontSize: 44, fontWeight: 'bold', marginBottom: 20 },
  endStat:   { color: '#FFFFFF', fontSize: 18, marginBottom: 8 },
  restartBtn:{ marginTop: 28, backgroundColor: '#4488FF', borderRadius: 14,
               paddingHorizontal: 48, paddingVertical: 16 },
  restartTxt:{ color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },

  // Start screen
  gameTitle: { color: '#FFFFFF', fontSize: 48, fontWeight: 'bold', textAlign: 'center', lineHeight: 56, marginBottom: 12 },
  gameSub:   { color: '#FFDD00', fontSize: 16, marginBottom: 8 },
  gameInst:  { color: '#888888', fontSize: 13, textAlign: 'center', marginBottom: 60, paddingHorizontal: 24 },
  startBtn:  { backgroundColor: '#22CCFF', borderRadius: 18, paddingHorizontal: 64, paddingVertical: 20 },
  startTxt:  { color: '#000000', fontSize: 22, fontWeight: 'bold' },
});
