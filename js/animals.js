import * as THREE from 'three';
import { rng, mat, lerp, approach, angleDiff, bakeRig, skinRig, breathe } from './util.js';
import { FLOOR, groundY } from './world.js';
import { E, C, P, cells, poly, scaled, sculpt } from './sculpt.js';
import { LOOK, TORSO, mix } from './looks.js';

// 參數化的四足動物：每個物種只是一組比例與顏色
const SPECIES = {
  boar: { len: 1.2, h: 0.6, w: 0.5, leg: 0.36, legW: 0.1, color: '#4b3d33', head: 0.38,
    foot: '#211a16', tail: 'thin', tailLen: 0.3, tailAngle: -0.5, speed: 1.1, wallow: true },
  piglet: { len: 0.62, h: 0.34, w: 0.28, leg: 0.2, legW: 0.06, color: '#8a6a4a', head: 0.24,
    foot: '#3a2c22', tail: 'thin', tailLen: 0.15, tailAngle: -0.5, speed: 1.3 },
  deer: { len: 1.05, h: 0.5, w: 0.36, leg: 0.72, legW: 0.06, color: '#a35f36', foot: '#2a211c', neck: 0.5, head: 0.27,
    tail: 'short', tailColor: '#f6f0e3', speed: 1.3, bounder: true },
  pangolin: { len: 0.9, h: 0.38, w: 0.4, leg: 0.15, legW: 0.08, color: '#7d5c3d', foot: '#4a3626', head: 0.19,
    tail: 'thick', tailLen: 0.78, tailAngle: -1.75, speed: 0.5, ball: true, dig: true },
  macaque: { len: 0.52, h: 0.36, w: 0.3, leg: 0.36, legW: 0.065, color: '#8f8169', foot: '#7d6f58', head: 0.27,
    tail: 'thin', tailLen: 0.42, tailAngle: -0.9, speed: 1.2, sitter: true, climber: true },
  serow: { len: 0.95, h: 0.56, w: 0.4, leg: 0.55, legW: 0.085, color: '#3d342e', foot: '#191513', neck: 0.25, head: 0.3,
    tail: 'short', speed: 1.1, climber: true },
  otter: { len: 0.85, h: 0.27, w: 0.27, leg: 0.12, legW: 0.065, color: '#5a4535', foot: '#3e2f25', head: 0.22,
    tail: 'thick', tailLen: 0.55, tailAngle: -1.45, speed: 1.0, swim: 0.85 },
  bear: { len: 1.3, h: 0.8, w: 0.72, leg: 0.46, legW: 0.17, color: '#1e1c1c', foot: '#141212', head: 0.46,
    tail: 'short', speed: 0.9, swim: 0.55 },
  // 大貓熊（新光特展館旁的戶外展場）：白身體、黑色四肢和肩帶、黑耳朵、黑眼圈
  panda: { len: 1.2, h: 0.78, w: 0.72, leg: 0.42, legW: 0.17, color: '#f4f2ec', legColor: '#1e1c1c', foot: '#141212', head: 0.48,
    tail: 'short', tailColor: '#f4f2ec', speed: 0.6, sitter: true },
  leopardcat: { len: 0.56, h: 0.28, w: 0.22, leg: 0.28, legW: 0.05, color: '#b48d5c', foot: '#a07a4c', head: 0.21,
    tail: 'thin', tailLen: 0.42, tailAngle: -1.25,
    speed: 1.0, arboreal: true },
  clouded: { len: 0.95, h: 0.42, w: 0.33, leg: 0.38, legW: 0.08, color: '#b8a07a', foot: '#a08a66', head: 0.27,
    tail: 'thin', tailLen: 0.85, tailAngle: -1.35, speed: 1.0, arboreal: true },
  // 兒童動物區
  pony: { len: 1.1, h: 0.6, w: 0.42, leg: 0.6, legW: 0.085, color: '#8a5534', foot: '#2b211b', neck: 0.5, neckTilt: 0.4, head: 0.3,
    tail: 'thin', tailLen: 0.62,
    tailAngle: -0.3, tailColor: '#2d211a', speed: 1.3, jumper: true },
  alpaca: { len: 0.95, h: 0.62, w: 0.5, leg: 0.6, legW: 0.075, color: '#e6d6ba', foot: '#5b4a3a', neck: 0.72, neckTilt: 0.12, head: 0.25,
    tail: 'short', speed: 1.0, roller: true },
  donkey: { len: 1.0, h: 0.58, w: 0.42, leg: 0.55, legW: 0.08, color: '#8f8983', foot: '#2b2622', neck: 0.45, head: 0.3,
    tail: 'thin', tailLen: 0.5,
    tailAngle: -0.25, tailColor: '#3e3833', speed: 1.1, scratcher: true },
  wildass: { len: 1.0, h: 0.56, w: 0.4, leg: 0.6, legW: 0.075, color: '#bdb7ad', foot: '#2b2622', neck: 0.45, head: 0.29,
    legColor: '#d9d4cb',
    tail: 'thin', tailLen: 0.5, tailAngle: -0.25, tailColor: '#3a3430', speed: 1.2 },
  pig: { len: 0.9, h: 0.5, w: 0.44, leg: 0.24, legW: 0.085, color: '#2b2624', foot: '#151211', head: 0.34,
    tail: 'thin', tailLen: 0.2, tailAngle: -0.6, speed: 0.9, wallow: true },
  raccoon: { len: 0.66, h: 0.38, w: 0.36, leg: 0.22, legW: 0.07, color: '#8d8780', foot: '#3a3532', head: 0.3,
    tail: 'thick', tailLen: 0.5,
    tailAngle: -1.7, speed: 1.0, swim: 0.35, washer: true },
  coati: { len: 0.72, h: 0.32, w: 0.28, leg: 0.24, legW: 0.06, color: '#8a5a34', foot: '#3a2a20', head: 0.24,
    tail: 'thin', tailLen: 0.75, tailAngle: -2.6, speed: 1.1, arboreal: true },
  meerkat: { len: 0.4, h: 0.25, w: 0.22, leg: 0.14, legW: 0.05, color: '#c8a679', foot: '#6b5238', head: 0.2,
    tail: 'thin', tailLen: 0.38, tailAngle: -1.0,
    sitter: true, upright: true, speed: 1.4, burrow: true },
  gibbon: { len: 0.44, h: 0.36, w: 0.3, leg: 0.5, legW: 0.06, color: '#3b2f27', foot: '#f2ede2', head: 0.26,
    sitter: true, upright: true, hanger: true, speed: 1.1 },
  // 熱帶雨林區
  // 大長臂猿：全身黑、比白手長臂猿大、手臂更長，喉嚨有會鼓起來的灰色喉囊
  siamang: { len: 0.5, h: 0.42, w: 0.36, leg: 0.52, legW: 0.07, armLen: 1.3, color: '#151312', foot: '#151312', head: 0.28,
    sac: '#8a7c76', sitter: true, upright: true, hanger: true,
    howl: true, speed: 1.0 },
  elephant: { len: 1.5, h: 1.0, w: 0.95, leg: 0.9, legW: 0.2, color: '#8d8a86', foot: '#6f6c68', head: 0.62,
    trunk: true, tail: 'thin', tailLen: 0.5, tailAngle: -0.3, speed: 0.8, swim: 0.28, sprayer: true },
  tiger: { len: 1.25, h: 0.5, w: 0.42, leg: 0.45, legW: 0.1, color: '#d9822b', foot: '#e9d8bc', head: 0.34,
    tail: 'thin', tailLen: 0.9, tailAngle: -1.2,
    bands: { color: '#2a1d14' }, speed: 1.0, climber: true, swim: 0.55 },
  tapir: { len: 1.25, h: 0.62, w: 0.5, leg: 0.42, legW: 0.11, color: '#2b2826', head: 0.36,
    tail: 'short', speed: 0.8, swim: 0.6, wallow: true },
  anteater: { len: 1.2, h: 0.55, w: 0.38, leg: 0.4, legW: 0.09, color: '#5a4e42', foot: '#d9ccb6', head: 0.2,
    tail: 'thick', tailLen: 0.95, tailAngle: -1.4,
    tailColor: '#3f362e', speed: 0.8, dig: true },
  // 水豚（參考使用者給的 low-poly 圖）：方正的橘棕色身體、大方頭、深棕色鈍鼻頭、小深色耳朵、小腿和腳是深棕色
  capybara: { len: 1.0, h: 0.6, w: 0.52, leg: 0.32, legW: 0.1, color: '#b8763f', sock: '#4a3226', foot: '#5e4334', head: 0.46,
    headUp: 0.12, speed: 0.7, swim: 0.75 },
  orangutan: { len: 0.55, h: 0.5, w: 0.45, leg: 0.38, legW: 0.1, armLen: 1.6, color: '#b4561f', foot: '#4a2c1c', head: 0.32,
    sitter: true, upright: true, hanger: true, speed: 0.8 },
  squirrelmonkey: { len: 0.42, h: 0.26, w: 0.22, leg: 0.28, legW: 0.05, color: '#8f8f74', legColor: '#e0b048', foot: '#e0b048', head: 0.24,
    tail: 'thin', tailLen: 0.75,
    tailAngle: -1.9, sitter: true, arboreal: true, speed: 1.3 },
  howler: { len: 0.5, h: 0.34, w: 0.3, leg: 0.38, legW: 0.065, color: '#1e1b1a', head: 0.27,
    tail: 'thin', tailLen: 0.7, tailAngle: -2.2, sitter: true, arboreal: true, howl: true, speed: 0.9 },
  // 無尾熊動物區
  // 無尾熊：灰色圓胖身體、大圓耳（earRim 是耳朵外圈的白毛）、黑色大鼻子、沒有尾巴；
  // treeDen：休息的地方在樹枝上，白天大多抱在樹上睡覺
  koala: { len: 0.5, h: 0.44, w: 0.4, leg: 0.22, legW: 0.075, color: '#9b9a98', foot: '#55524f', head: 0.38,
    headUp: 0.08,
    sitter: true, arboreal: true, treeDen: true, speed: 0.5 },
  // 非洲動物區
  africanelephant: { len: 1.55, h: 1.05, w: 0.95, leg: 0.95, legW: 0.2, color: '#8a8580', foot: '#6f6a66', head: 0.62,
    trunk: true, tail: 'thin', tailLen: 0.5, tailAngle: -0.3, speed: 0.8, swim: 0.28, sprayer: true },
  rhino: { len: 1.45, h: 0.8, w: 0.75, leg: 0.4, legW: 0.17, color: '#9a958c', foot: '#7d7870', head: 0.48,
    tail: 'short', speed: 0.7, wallow: true },
  bongo: { len: 1.05, h: 0.52, w: 0.38, leg: 0.62, legW: 0.07, color: '#a8471f', foot: '#2a1d16', neck: 0.35, neckTilt: 0.5, head: 0.27,
    tail: 'thin', tailLen: 0.3, tailAngle: -0.4, speed: 1.0 },
  giraffe: { len: 1.0, h: 0.6, w: 0.42, leg: 1.25, legW: 0.08, color: '#e7b462', foot: '#5a4030', neck: 1.5, neckTilt: 0.25, head: 0.26,
    tail: 'thin', tailLen: 0.5, tailAngle: -0.3, speed: 0.9 },
  lion: { len: 1.15, h: 0.5, w: 0.42, leg: 0.45, legW: 0.1, color: '#c99b5a', foot: '#c4955a', head: 0.36,
    tail: 'thin', tailLen: 0.8, tailAngle: -1.2, speed: 0.9, climber: true },
  hippo: { len: 1.5, h: 0.75, w: 0.85, leg: 0.28, legW: 0.16, color: '#7d6b6e', head: 0.55,
    tail: 'short', speed: 0.6, swim: 0.75 },
  eland: { len: 1.25, h: 0.62, w: 0.45, leg: 0.7, legW: 0.08, color: '#b8936a', foot: '#3a2e24', neck: 0.4, neckTilt: 0.5, head: 0.3,
    bands: { color: '#efe6d4' }, tail: 'thin', tailLen: 0.45, tailAngle: -0.3, speed: 0.9 },
  zebra: { len: 1.05, h: 0.6, w: 0.4, leg: 0.6, legW: 0.08, color: '#f2efe8', foot: '#1b1918', neck: 0.5, neckTilt: 0.4, head: 0.3,
    tail: 'thin', tailLen: 0.55,
    tailAngle: -0.3, tailColor: '#1b1918', speed: 1.2, bounder: true },
  baboon: { len: 0.6, h: 0.4, w: 0.34, leg: 0.38, legW: 0.07, color: '#8a7d5e', foot: '#4a3f3a', head: 0.27,
    tail: 'thin', tailLen: 0.5, tailAngle: -0.9, sitter: true, climber: true, speed: 1.1 },
  chimp: { len: 0.5, h: 0.45, w: 0.4, leg: 0.42, legW: 0.09, armLen: 1.25, color: '#1f1b19', foot: '#2a2420', head: 0.3,
    sitter: true, upright: true, climber: true, speed: 1.0 },
  gorilla: { len: 0.6, h: 0.62, w: 0.6, leg: 0.42, legW: 0.13, armLen: 1.35, color: '#1c1a1a', foot: '#151313', head: 0.36,
    sitter: true, upright: true, speed: 0.7 },
  lemur: { len: 0.42, h: 0.26, w: 0.22, leg: 0.28, legW: 0.05, color: '#9a948c', foot: '#2a2624', head: 0.22,
    tail: 'thin', tailLen: 0.9,
    tailAngle: -2.5, tailColor: '#efeae2', sitter: true, arboreal: true, speed: 1.2 },
  // 沙漠動物區
  camel: { len: 1.2, h: 0.6, w: 0.48, leg: 0.85, legW: 0.09, color: '#b88a55', foot: '#8a6a45', neck: 0.7, neckTilt: 0.9, head: 0.3,
    tail: 'thin', tailLen: 0.35, tailAngle: -0.3, speed: 0.8, roller: true },
  addax: { len: 1.0, h: 0.5, w: 0.38, leg: 0.6, legW: 0.07, color: '#e9e0cc', foot: '#c9bca2', neck: 0.3,
    neckTilt: 0.5, head: 0.27,
    tail: 'thin', tailLen: 0.3, tailAngle: -0.4, speed: 0.9 },
  // 澳洲動物區
  emu: { bird: true, len: 0.85, h: 0.68, w: 0.62, leg: 1.0, legW: 0.07, color: '#6a5848', neckColor: '#7a8a9a', neckLen: 0.8,
    neckBend: 0.2, head: 0.16, legColor: '#5a5450',
    foot: '#4a4440', tail: 'short', tailColor: '#4a3c30', speed: 1.1, bounder: true },
  // 溫帶動物區
  asianbear: { len: 1.3, h: 0.8, w: 0.72, leg: 0.46, legW: 0.17, color: '#1a1818', foot: '#121010', head: 0.46,
    tail: 'short', speed: 0.9, swim: 0.55, climber: true },
  redpanda: { len: 0.6, h: 0.3, w: 0.3, leg: 0.22, legW: 0.06, color: '#b5482a', legColor: '#2a1d18',
    head: 0.24, tail: 'thick', tailLen: 0.6,
    tailAngle: -1.7, arboreal: true, speed: 0.9 },
  cougar: { len: 1.1, h: 0.45, w: 0.36, leg: 0.42, legW: 0.08, color: '#b88a5a', foot: '#a87a4a', head: 0.3,
    tail: 'thin', tailLen: 0.85, tailAngle: -1.3, speed: 1.0, climber: true },
  przewalski: { len: 1.05, h: 0.58, w: 0.44, leg: 0.52, legW: 0.085, color: '#c69a5e', sock: '#3a2e24', foot: '#2a221c', neck: 0.45,
    neckTilt: 0.45, head: 0.32, tail: 'thin', tailLen: 0.6,
    tailAngle: -0.3, tailColor: '#3a2e24', speed: 1.2, roller: true },
  // 鳥園
  crane: { bird: true, len: 0.7, h: 0.45, w: 0.4, leg: 1.0, legW: 0.03, color: '#f6f4ef', neckColor: '#1e1c1c',
    neckLen: 1.1, neckBend: 0.25, head: 0.16, legColor: '#2a2624',
    foot: '#2a2624', tail: 'short', tailColor: '#1e1c1c', speed: 0.8, filter: true, swim: 0.2 },
  spoonbill: { bird: true, len: 0.55, h: 0.36, w: 0.32, leg: 0.75, legW: 0.03, color: '#f4f2ec', neckLen: 0.8, neckBend: 0.3, head: 0.15,
    legColor: '#1e1c1c', foot: '#1e1c1c', tail: 'short', speed: 0.9,
    filter: true, swim: 0.22 },
  ibis: { bird: true, len: 0.52, h: 0.34, w: 0.3, leg: 0.7, legW: 0.03, color: '#e2382c', neckLen: 0.7, neckBend: 0.5, head: 0.14,
    legColor: '#d8483c', foot: '#d8483c', tail: 'short', speed: 0.9, filter: true, swim: 0.22 },
  pelican: { bird: true, len: 0.85, h: 0.5, w: 0.5, leg: 0.45, legW: 0.04, color: '#f4f0ea', neckLen: 0.7, neckBend: 0.6, head: 0.2,
    legColor: '#e8a87a', foot: '#e8a87a', tail: 'short',
    speed: 0.7, swim: 0.3, filter: true },
  eagle: { bird: true, len: 0.55, h: 0.45, w: 0.4, leg: 0.35, legW: 0.04, color: '#5a4632', neckColor: '#4a3a2a', neckLen: 0.25,
    neckBend: 0, head: 0.22, legColor: '#e8c040',
    foot: '#e8c040', tail: 'short', tailColor: '#2a2420', speed: 0.7, arboreal: true },
  mandarin: { bird: true, len: 0.5, h: 0.3, w: 0.3, leg: 0.15, legW: 0.03, color: '#7a5a3a', neckColor: '#e8803a', neckLen: 0.2,
    neckBend: 0, head: 0.17,
    legColor: '#e8a040', foot: '#e8a040', tail: 'short', tailColor: '#4a3a2a', speed: 0.8, swim: 0.35 },
  pheasant: { bird: true, len: 0.6, h: 0.38, w: 0.3, leg: 0.35, legW: 0.035, color: '#2a2e5a', neckColor: '#1e2244',
    neckLen: 0.3, neckBend: 0.1, head: 0.16,
    legColor: '#d62a2a', foot: '#d62a2a', tail: 'thin', tailLen: 0.7, tailAngle: -0.4, tailColor: '#f4f2ec', speed: 1.0 },
  macaw: { bird: true, len: 0.45, h: 0.35, w: 0.3, leg: 0.2, legW: 0.035, color: '#d62a2a', neckLen: 0.3, neckBend: 0, head: 0.2,
    legColor: '#5a5450', foot: '#5a5450', tail: 'thin', tailLen: 0.8,
    tailAngle: -1.2, tailColor: '#d62a2a', speed: 0.8, arboreal: true },
  // 極地動物區：企鵝（直立的高方塊身體、短脖子、翅膀變成鰭狀肢）
  kingpenguin: { bird: true, len: 0.42, h: 0.82, w: 0.44, leg: 0.1, legW: 0.05, color: '#2a2e36', neckColor: '#141416',
    neckLen: 0.34, neckBend: 0, head: 0.21,
    legColor: '#1e1c1c', foot: '#1e1c1c', tail: 'short', tailColor: '#1e2026', speed: 0.5, swim: 0.55, climber: true },
  africanpenguin: { bird: true, len: 0.38, h: 0.62, w: 0.38, leg: 0.1, legW: 0.05, color: '#1e1e22', neckColor: '#141416',
    neckLen: 0.28, neckBend: 0, head: 0.19,
    legColor: '#1e1c1c', foot: '#2a2420', tail: 'short', tailColor: '#141416', speed: 0.55, swim: 0.55, climber: true },
  magellanic: { bird: true, len: 0.4, h: 0.66, w: 0.4, leg: 0.1, legW: 0.05, color: '#24262c', neckColor: '#141416',
    neckLen: 0.28, neckBend: 0, head: 0.19,
    legColor: '#2a2420', foot: '#d8a0a0', tail: 'short', tailColor: '#141416', speed: 0.55, swim: 0.55, climber: true },
  // 蟲蟲探索谷（insect：另一套產生器，六隻腳）
  // 大白斑蝶：白色半透明感的大翅膀、黑色翅脈和斑點
  ideabutterfly: { insect: true, dotBody: '#f4f2ea', flyer: true, len: 0.5, h: 0.12, w: 0.12, leg: 0.12, legW: 0.018, color: '#1a1410', head: 0.1, antennaLen: 0.32,
    wings: '#f4f2ea', wingSize: 0.62, wingEdge: '#1a1410',
    speed: 0.9 },
  // 枯葉蝶：翅膀正面深藍紫色加一道橘色斜帶，合起來是枯葉的褐色
  kallima: { insect: true, flyer: true, len: 0.45, h: 0.12, w: 0.12, leg: 0.12, legW: 0.018, color: '#3a2a1e', head: 0.09, antennaLen: 0.28,
    wings: '#2a2a5a', wingSize: 0.52, wingEdge: '#8a6a44', wingBand: '#e8862a', speed: 0.9 },
  // 獨角仙：深紅褐色的亮殼、頭上分叉的長角
  beetle: { insect: true, len: 0.62, h: 0.28, w: 0.36, leg: 0.2, legW: 0.035, color: '#3a2418', thorax: '#2e1c12', shell: '#4a2c1a', head: 0.14,
    horn: '#2a1810', antennaLen: 0.12, speed: 0.4, arboreal: true },
  // 紅鶴：兩隻腿、S 形脖子、彎曲的喙（bird 走另一套頭部與腿）
  // 熱帶雨林（第五輪補上）：雙角犀鳥、馬來長吻鱷、小爪水獺、棉頭絹猴、熊狸
  hornbill: { bird: true, len: 0.7, h: 0.42, w: 0.36, leg: 0.3, legW: 0.04, color: '#1e1c1c', neckColor: '#f2e6b0', neckLen: 0.35,
    neckBend: 0.1, head: 0.2, wingBand: '#f6f4ee',
    legColor: '#4a4442', foot: '#4a4442', tail: 'thin', tailLen: 0.8, tailAngle: -1.3, tailColor: '#f6f4ee', speed: 0.8, arboreal: true },
  gharial: { len: 1.6, h: 0.28, w: 0.42, leg: 0.12, legW: 0.07, color: '#5a5a3e', foot: '#4a4a32', head: 0.22,
    tail: 'thick', tailLen: 1.2, tailAngle: -1.55, tailColor: '#4f4f36', speed: 0.5, swim: 0.85 },
  clawedotter: { len: 0.7, h: 0.24, w: 0.24, leg: 0.11, legW: 0.06, color: '#7a5a40', foot: '#5a4230', head: 0.2,
    tail: 'thick', tailLen: 0.45, tailAngle: -1.45, speed: 1.2, swim: 0.85 },
  tamarin: { len: 0.32, h: 0.2, w: 0.18, leg: 0.2, legW: 0.04, color: '#5a4a3a', legColor: '#f2eee6', foot: '#2a2420', head: 0.18,
    tail: 'thin', tailLen: 0.7, tailAngle: -2.4,
    tailColor: '#8a5a3a', sitter: true, arboreal: true, speed: 1.3 },
  binturong: { len: 0.95, h: 0.38, w: 0.34, leg: 0.24, legW: 0.08, color: '#1e1c1c', foot: '#151312', head: 0.26,
    tail: 'thick', tailLen: 0.95, tailAngle: -1.9, speed: 0.6, arboreal: true },
  // 兒童區：家禽（雞）、狐猴（和非洲區同一種模型）
  chicken: { bird: true, len: 0.42, h: 0.34, w: 0.28, leg: 0.22, legW: 0.035, color: '#f6f2e8', neckLen: 0.22, neckBend: 0, head: 0.15,
    legColor: '#f2c94c', foot: '#f2c94c', tail: 'thin', tailLen: 0.35,
    tailAngle: -0.6, tailColor: '#2a2420', speed: 0.9 },
  // 鳥園：維多利亞冠鴿（鳩鴿區）
  crownpigeon: { bird: true, len: 0.5, h: 0.36, w: 0.3, leg: 0.3, legW: 0.035, color: '#7d93b8', neckColor: '#8aa0c4', neckLen: 0.25,
    neckBend: 0.1, head: 0.15, wingBand: '#9a3a4a',
    legColor: '#9a3a4a', foot: '#9a3a4a', tail: 'short', tailColor: '#5a6f94', speed: 0.8 },
  // 兩棲爬蟲動物館：緬甸蟒、輻射龜、綠鬣蜥、草莓箭毒蛙（都很小，展場是玻璃箱）
  python: { len: 1.8, h: 0.16, w: 0.2, leg: 0.02, legW: 0.012, color: '#d9c48a', foot: '#d9c48a', head: 0.16,
    spots: { color: '#8a6a3a' }, tail: 'thick', tailLen: 1.2, tailAngle: -1.5, tailColor: '#d9c48a', speed: 0.3 },
  tortoise: { len: 0.55, h: 0.22, w: 0.42, leg: 0.1, legW: 0.07, color: '#8a7a5a', foot: '#6a5a40', head: 0.15,
    tail: 'short', tailColor: '#8a7a5a', speed: 0.2 },
  iguana: { len: 0.6, h: 0.2, w: 0.2, leg: 0.12, legW: 0.045, color: '#6fa64a', foot: '#4f7f3a', head: 0.16,
    tail: 'thin', tailLen: 0.9, tailAngle: -1.5, tailColor: '#5f8f42', speed: 0.5, arboreal: true },
  dartfrog: { len: 0.3, h: 0.16, w: 0.24, leg: 0.1, legW: 0.05, color: '#d6282a', legColor: '#2a4ad0', foot: '#2a4ad0', head: 0.15,
    spots: { color: '#1e1c1c' }, speed: 0.6, hop: true },
  flamingo: { bird: true, len: 0.62, h: 0.4, w: 0.36, leg: 0.95, legW: 0.03, color: '#f4a6b6', legColor: '#e88aa0', foot: '#e88aa0',
    head: 0.16, tail: 'short', tailColor: '#f19aae', speed: 0.8, swim: 0.22, filter: true },
};for (const k in SPECIES) SPECIES[k].look = k; // 外形寫在 looks.js，用同一個名字對應

// 方塊堆疊（voxel）風格：所有零件都是方塊，參考 Reference/ 裡的積木動物圖
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BOXD = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0); // 從頂端往下長（腿、尾巴、象鼻）
const CONE = new THREE.ConeGeometry(0.5, 1, 6);

function part(geo, color, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const box = (color, sx, sy, sz, x, y, z) => part(BOX, color, sx, sy, sz, x, y, z);
// 貼在表面的花紋薄片：不投影
const patch = (color, sx, sy, sz, x, y, z) => { const m = box(color, sx, sy, sz, x, y, z); m.castShadow = false; return m; };

// 兩段式的腿：髖（藏在身體裡）→ 大腿 → 膝 → 小腿 → 蹄／掌
function legSizes(s, hind) {
  const total = (s.leg + s.h * 0.32) * (hind ? 1 : s.armLen || 1); // 紅毛猩猩的手臂比腳長很多
  const footH = s.legW * 0.9, up = total * 0.5;
  return { up, low: total * 0.5 - footH * 0.5 + (hind ? total * 0.03 : 0), footH };
}
function makeLeg(s, l, x, z, hind) {
  const { up, low, footH } = legSizes(s, hind);
  const k = l.legThick || (s.bird && l.stubby ? 0.75 : l.torso === 'monkey' || l.torso === 'ape' ? 0.85 : 1), wU = s.legW * 2.3 * k, wL = s.legW * 1.75 * k;
  const color = s.legColor || s.color, [lowC, upC] = l.legC || [];
  const cU = upC || color, cL = lowC || s.sock || color, foot = !hind && l.hand ? l.hand : s.foot || color;
  const hip = new THREE.Group(), knee = new THREE.Group();
  hip.position.set(x, -s.h * 0.1, z);
  knee.position.y = -up;
  hip.add(knee);
  if (s.bird) {
    hip.add(part(BOXD, s.color, wU * 1.5, up * 0.45, wU * 1.3)); // 腿根的羽毛
    hip.add(part(BOXD, color, wL, up + wL * 0.3, wL));
    knee.add(part(BOXD, color, wL, low, wL));
    const f = Math.max(s.w * 0.4, 0.09); // 腳掌：三根往前的趾、一根往後
    const y = -low - footH * 0.3;
    for (const a of [-1, 0, 1]) { const t = box(l.toe || foot, f, 0.032, f * 0.24, f * 0.42, y, a * f * 0.3); t.rotation.y = -a * 0.4; knee.add(t); }
    knee.add(box(l.toe || foot, f * 0.4, 0.03, f * 0.22, -f * 0.2, y, 0));
    return { hip, knee, hind, baseHip: 0, baseKnee: 0 };
  }
  // 大腿上粗下細（兩段），後腿的臀部再寬一點
  const deep = hind ? 1.3 : 1.08;
  hip.add(part(BOXD, cU, wU * deep, up * 0.62, wU));
  hip.add(part(BOXD, cU, (wU * deep + wL) / 2, up * 0.45 + wL * 0.3, (wU + wL) / 2, 0, -up * 0.55, 0));
  knee.add(part(BOXD, cL, wL, low, wL));
  if (l.legBands) {
    const [c, n] = l.legBands;
    for (let i = 0; i < n; i++) knee.add(patch(c, wL * 1.05, low * 0.42 / n, wL * 1.05, 0, -low * ((i + 0.4) / n) * 0.9, 0));
    for (let i = 0; i < 2; i++) hip.add(patch(c, (wU * deep + wL) / 2 * 1.05, up * 0.09, (wU + wL) / 2 * 1.05, 0, -up * (0.68 + i * 0.2), 0));
  }
  if (l.legFn) for (const side of [1, -1]) { // 腿上的斑點
    for (const [g, w, len, n] of [[hip, wU * deep, up * 0.6, 2], [knee, wL, low * 0.7, 2]]) for (let i = 0; i < n; i++) {
      g.add(patch(l.legFn, w * 0.34, w * 0.34, 0.012, w * (i % 2 ? 0.18 : -0.2), -len * (0.35 + i * 0.5), side * ((g === hip ? wU : wL) / 2 + 0.004)));
    }
  }
  knee.add(box(foot, wL * 1.25, footH, wL * 1.15, wL * 0.14, -low - footH * 0.3, 0));
  const pillar = l.torso === 'heavy'; // 大象、犀牛、河馬：直直的柱子腿
  return { hip, knee, hind, baseHip: hind ? (pillar ? 0.1 : 0.3) : 0, baseKnee: hind ? (pillar ? -0.18 : -0.55) : 0 };
}

// 坐姿（靈長類、大貓熊、無尾熊、狐獴）：依身體和四肢的長度算出屁股坐在地上、腳掌和手放好的角度
function sitPose(s) {
  const { len: L, h: H, leg } = s, th = s.sitTilt || (s.upright ? 1.32 : 1.12), sn = Math.sin(th), cs = Math.cos(th);
  const d = L * 0.47 * sn + H * 0.36 * cs; // 身體中心離地
  const hind = legSizes(s, true), arm = legSizes(s, false);
  const yh = d - L * 0.3 * sn - H * 0.1 * cs, ys = d + L * 0.3 * sn - H * 0.1 * cs;
  const lowH = hind.low + hind.footH * 0.8, reach = arm.up + arm.low + arm.footH * 0.8;
  let al = 2.0;
  while (al > 0.9 && yh - hind.up * Math.cos(al) > lowH) al -= 0.05;
  const kneeY = yh - hind.up * Math.cos(al);
  const be = Math.acos(Math.max(-1, Math.min(1, kneeY / lowH))) * (kneeY < lowH * 0.45 ? 1 : -0.6);
  // 手夠長就撐在地上（兩段式：手肘往後彎，手掌落在肩膀前面一點），不然放在膝蓋、肚子前面
  let ua = 0.3, fa = 1.0;
  if (reach > ys * 1.02) {
    const f = Math.min(0.4 * reach, L * 0.3 + s.head * 0.3), lo = reach - arm.up, dd = Math.min(reach * 0.999, Math.hypot(ys, f)), base = Math.atan2(f, ys);
    ua = base - Math.acos(Math.max(-1, Math.min(1, (arm.up ** 2 + dd ** 2 - lo ** 2) / (2 * arm.up * dd))));
    fa = base + Math.acos(Math.max(-1, Math.min(1, (lo ** 2 + dd ** 2 - arm.up ** 2) / (2 * lo * dd))));
  }
  const hs = s.head * 1.2, up = L * 0.4 + hs * 0.36, fwd = -hs * 0.12;
  return {
    th, y: d - (leg + H * 0.42), hip: al - th, knee: be - al,
    arm: ua - th, elbow: fa - ua,
    head: new THREE.Vector3(up * sn + fwd * cs, up * cs - fwd * sn, 0), tail: -1.62 - th,
  };
}

// 昆蟲（insect）：頭、胸、腹三節，六隻細腳、兩根觸角；蝴蝶有前後翅，獨角仙有長角和翅鞘
function buildInsect(s, R) {
  const root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(rig); rig.add(body);
  const { len: L, h: H, w: W, leg } = s, hs = s.head;
  body.position.y = leg + H * 0.5;
  const torso = sculpt(s.shell ? 0.034 : 0.026, s.shell ? [
    E(-L * 0.18, H * 0.06, 0, L * 0.4, H * 0.62, W * 0.56, s.shell, 2.3), P(-L * 0.18, -H * 0.4, 0, L * 0.5, H * 0.3, W, '#24140c'),
    E(L * 0.24, H * 0.04, 0, L * 0.17, H * 0.54, W * 0.5, s.thorax, 2.3), poly([[L * 0.28, H * 0.5, 0], [L * 0.38, H * 0.95, 0], [L * 0.5, H * 1.05, 0]], 0.035, 0.025, s.horn),
  ] : [poly([[-L * 0.5, -H * 0.1, 0], [-L * 0.1, 0, 0]], H * 0.3, H * 0.45, s.color), E(L * 0.12, H * 0.05, 0, L * 0.18, H * 0.6, W * 0.6, s.color)],
  s.shell ? (x, y, z) => (y > 0 && x < L * 0.07 && Math.abs(z) < 0.034 ? '#1a0e08' : x < L * 0.09 && x > L * 0.04 ? '#1a0e08' : null) : (x) => (s.dotBody && Math.sin(x * 90) > 0.4 ? s.dotBody : null));
  body.add(torso);
  head.position.set(L * 0.42, H * 0.1, 0);
  body.add(head);
  head.add(sculpt(0.026, [E(0, 0, 0, hs * 0.55, hs * 0.5, hs * 0.55, s.color),
    // 獨角仙：頭上一根往上彎、末端分叉的長角
    s.horn && [poly([[hs * 0.3, hs * 0.2, 0], [hs * 1.2, hs * 0.9, 0], [hs * 1.9, hs * 2.1, 0], [hs * 1.95, hs * 2.7, 0]], 0.045, 0.034, s.horn), poly([[hs * 1.92, hs * 2.6, 0], [hs * 1.95, hs * 3.1, 0.1], [hs * 1.75, hs * 3.4, 0.16]], 0.032, 0.026, s.horn)]]));
  for (const side of [1, -1]) {
    head.add(patch('#0e0a08', hs * 0.4, hs * 0.45, 0.03, hs * 0.22, hs * 0.1, side * hs * 0.54));
    head.add(patch('#ffffff', hs * 0.12, hs * 0.12, 0.034, hs * 0.3, hs * 0.2, side * hs * 0.545));
    const an = new THREE.Group(); // 觸角往前上方伸，蝴蝶的末端膨大
    an.position.set(hs * 0.3, hs * 0.4, side * hs * 0.2);
    an.rotation.set(side * 0.35, 0, -0.75);
    an.add(part(BOXD, '#1a1410', 0.016, s.antennaLen, 0.016).rotateZ(Math.PI));
    if (s.wings) an.add(box('#1a1410', 0.032, 0.06, 0.032, 0, s.antennaLen, 0));
    head.add(an);
  }
  // 六隻腳：先往外張開（外層群組），髖、膝和四腳動物一樣給 pose 擺動
  const legs = [];
  for (const [x, hind, yaw] of [[L * 0.3, false, 0.5], [L * 0.12, false, 0], [-L * 0.04, true, -0.5]]) for (const side of [1, -1]) {
    const splay = new THREE.Group();
    splay.position.set(x, -H * 0.2, side * W * 0.36);
    splay.rotation.set(-side * 1.15, -side * yaw, 0, 'YXZ');
    const hip = new THREE.Group(), knee = new THREE.Group(), a = leg * 0.9;
    splay.add(hip); hip.add(knee);
    hip.add(part(BOXD, s.legColor || '#1a1410', s.legW * 1.2, a, s.legW * 1.2));
    knee.position.y = -a;
    knee.rotation.x = side * 0.95; // 小腿往下折回地面
    knee.add(part(BOXD, s.legColor || '#1a1410', s.legW, leg * 0.62, s.legW));
    body.add(splay);
    legs.push({ hip, knee, hind, baseHip: 0, baseKnee: 0, insect: true });
  }
  // 蝴蝶翅膀：上面一層是翅膀正面，下面一層是合起來時看到的背面
  let wings = null;
  if (s.wings) wings = [1, -1].map((side) => {
    const w = new THREE.Group(), f = s.wingSize, u = 0.024, leaf = !!s.wingBand;
    w.position.set(L * 0.12, H * 0.4, side * W * 0.3);
    const e = (x, z, rx, rz, c, p) => E(x * f, 0, side * z * f, rx * f, u, rz * f, c, p);
    const edge = s.wingEdge, inner = s.wings;
    w.add(sculpt(u, [
      e(-0.3, 0.36, 0.36, 0.4, edge, 2.2), { ...e(-0.3, 0.34, 0.31, 0.35, inner, 2.2), paint: true },
      leaf && C(-0.45 * f, 0, side * 0.2 * f, -0.82 * f, 0, side * 0.12 * f, 0.09 * f, 0.03 * f, edge),
      e(0.16, 0.56, 0.32, 0.5, edge, 2.1), C(0.05 * f, 0, side * 0.1 * f, 0.38 * f, 0, side * (leaf ? 1.12 : 0.98) * f, 0.13 * f, 0.09 * f, edge),
      { ...e(0.15, 0.52, 0.27, 0.44, inner, 2.1), paint: true },
    ], (x, y, z, c) => {
      const X = x / f, Z = Math.abs(z) / f;
      if (leaf) {
        if (y < 0) return Math.abs(X * 0.9 - (Z - 0.35) * 0.55) < 0.03 ? '#5a3c22' : Math.sin((X + Z) * 26) > 0.86 ? '#7a5632' : '#a87c4c'; // 背面：像枯葉，一條葉脈
        if (X > 0 && Math.abs(Z - 0.62 + X * 0.35) < 0.1) return s.wingBand;
        return c === inner ? (X < -0.1 ? '#3b4a8c' : '#2c3a86') : Z > 0.9 ? '#1e1a2e' : c;
      }
      if (c !== inner) return null;
      const a = Math.atan2(Z - 0.02, X), [d] = cells(X, 0, Z, 0.24);
      return Math.abs(Math.sin(a * 5.5)) < 0.13 || d < 0.2 ? edge : null; // 大白斑蝶：黑色翅脈和斑點
    }, false));
    w.userData.side = side;
    body.add(w);
    return w;
  });
  return { root, rig, body, legs, head, torso, tail: null, ball: null, wings, trunk: null, sac: null, spec: s };
}

function buildAnimal(s, R) {
  if (s.insect) return buildInsect(s, R);
  const l = LOOK[s.look];
  const root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(rig); rig.add(body);
  const { len: L, h: H, w: W, leg } = s;
  body.position.y = leg + H * 0.42;
  const hs = s.head * (l.headK || 1) * (s.bird ? 1.1 : 1.2); // 積木風格的頭比較大
  const u = l.u || Math.max(L / 22, Math.min(H, W) / 9) * (l.uK || 1), hu = hs * (l.headU || 0.115);
  const b = (x, y, z, rx, ry, rz, c, p) => E(x * L, y * H, z * W, rx * L, ry * H, rz * W, c, p);

  // 頭的位置和脖子
  const shapes = [];
  if (s.bird) {
    const nk = s.neckLen ?? 1, bend = s.neckBend ?? 1;
    let pts = [0, 0.22, -0.04, 0.1].map((dx, k) => [L * ((l.stubby ? 0.27 : 0.36) + dx * bend), H * (k ? 0.3 : 0.15) + [0, 0.42, 0.86, 1.22][k] * nk, 0]);
    if (l.wing.flipper) pts = [[0, H * 0.2, 0], [L * 0.04, H * 0.5 + hs * 0.3, 0]];
    const r1 = l.neckW || hs * 0.44, r0 = l.neckW ? l.neckW * 1.5 : hs * 0.62, n = pts.length - 1;
    for (let k = 0; k < n; k++) {
      const c = (k === 0 ? l.neckBase : l.neckTop) || s.neckColor || s.color;
      shapes.push(C(...pts[k], ...pts[k + 1], lerp(r0, r1, k / n), lerp(r0, r1, (k + 1) / n), c));
      if (l.neckNape && k) shapes.push({ ...C(pts[k][0] - r1, pts[k][1], 0, pts[k + 1][0] - r1, pts[k + 1][1], 0, r1 * 0.9, r1 * 0.9, l.neckNape), paint: true });
    }
    head.position.set(...pts[n]);
  } else if (l.neck || s.neck) {
    const tilt = s.neckTilt ?? 0.45, sn = Math.sin(tilt), cs = Math.cos(tilt);
    const pts = l.neck ? l.neck(s) : [[L * 0.3, H * 0.12], [L * 0.5 + sn * s.neck * 0.74, H * 0.2 + cs * s.neck * 1.02]];
    const r0 = Math.min(H * 0.4, W * 0.46) * (l.neckR || 1), r1 = hs * 0.33 * (l.neckR || 1), n = pts.length - 1;
    const c = l.fluffy || s.color;
    for (let k = 0; k < n; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1], d = Math.hypot(bx - ax, by - ay), px = -(by - ay) / d, py = (bx - ax) / d; // p：脖子背面的方向
      const ra = lerp(r0, r1, k / n), rb = lerp(r0, r1, (k + 1) / n);
      shapes.push(C(ax, ay, 0, bx, by, 0, ra, rb, c, 1.1));
      if (l.mane) shapes.push(C(ax + px * (ra + 0.01), ay + py * (ra + 0.01), 0, bx + px * (rb + 0.03), by + py * (rb + 0.03), 0, 0.05, 0.05, l.mane[0], 0.05 / l.mane[1]));
      const front = l.neckBelly || l.neckFringe;
      if (front) shapes.push({ ...C(ax - px * ra, ay - py * ra, 0, bx - px * rb, by - py * rb, 0, ra * 0.7, rb * 0.7, front), paint: true });
      if (l.neckBand) shapes.push(P(lerp(ax, bx, 0.25) - px * ra * 0.6, lerp(ay, by, 0.25) - py * ra * 0.6, 0, 0.06, 0.05, ra, l.neckBand));
    }
    head.position.set(...pts[n], 0);
  } else head.position.set(...(l.headAt ? [l.headAt[0] * L, l.headAt[1]] : [L * 0.47, H * 0.16 + (l.headUp ?? s.headUp ?? 0) * (l.headUp ? H : 1)]), 0);

  // 身體
  const base = l.torso ? scaled(TORSO[l.torso](s.color), L, H, W) : [];
  const extra = l.body ? [l.body(s, b)].flat(3).filter(Boolean) : [];
  if (l.extra) extra.push(...[l.extra(s)].flat(3));
  if (l.fluffy) for (let i = 0; i < 26; i++) { // 羊毛：一球一球的
    const a = i * 2.4, x = ((i * 0.618) % 1 - 0.5) * L * 0.95, r = W * 0.2;
    extra.push(E(x, Math.sin(a) * H * 0.42, Math.abs(Math.cos(a)) * W * 0.42, r, r, r, i % 3 ? l.fluffy : '#e8dabe'));
  }
  if (l.spikes) for (let x = -0.46; x < 0.42; x += 0.075) extra.push(E(x * L, H * 0.48, 0, 0.02, l.spikes[1], 0.02, l.spikes[0]));
  if (!l.tail && s.tail === 'short') extra.push(E(-L * 0.52, H * 0.18, 0, 0.07, 0.1, 0.06, s.tailColor || s.color));
  if (l.tail === 'puff') extra.push(E(-L * 0.52, H * 0.2, 0, 0.13, 0.15, 0.12, l.fluffy));
  const shag = l.shag && ((x, y, z) => (Math.sin(x * 55 + Math.abs(z) * 30) > 0.55 && Math.sin(y * 24 + x * 9) > -0.3 ? l.shag : null));
  const torso = sculpt(u, [...base, ...shapes, ...extra], mix(shag, l.fn?.(s)), !l.asym);
  body.add(torso);

  // 腿：[左前, 右前, 左後, 右後]
  const primate = l.torso === 'monkey' || l.torso === 'ape';
  const oz = W * (l.legOut || (primate ? 0.4 : 0.27));
  const legs = s.bird
    ? [makeLeg(s, l, 0, W * 0.24, false), makeLeg(s, l, 0, -W * 0.24, false)]
    : [makeLeg(s, l, L * 0.3, oz, false), makeLeg(s, l, L * 0.3, -oz, false), makeLeg(s, l, -L * 0.3, primate ? W * 0.32 : oz, true), makeLeg(s, l, -L * 0.3, primate ? -W * 0.32 : -oz, true)];
  legs.forEach((g, i) => { if (l.noLegs || (l.frontOnly && i > 1)) g.hip.clear(), g.hip.add(g.knee), g.knee.clear(); body.add(g.hip); });

  // 頭和眼睛（眼睛貼在雕塑的表面上）
  const skull = sculpt(hu, scaled(l.head, hs), l.headFn?.(hs));
  head.add(skull);
  body.add(head);
  const eye = l.eye;
  for (const side of [1, -1]) {
    const lay = (c, k, out, dx = 0, dy = 0) => {
      if (eye.front) {
        const [y, z, e] = eye.front, w = hs * e * k;
        head.add(patch(c, 0.02, w, w, skull.userData.frontX(y * hs, z * hs) + out, y * hs + dy * hs * e, side * (z * hs + dx * hs * e)));
      } else {
        const [x, y, e] = eye, w = hs * e * k;
        head.add(patch(c, w, w, 0.02, x * hs + dx * hs * e, y * hs + dy * hs * e, side * (skull.userData.sideZ(x * hs, y * hs) + out)));
      }
    };
    if (l.eyeRing || l.eyeColor) lay(l.eyeRing || l.eyeColor, 1.5, -0.004);
    lay('#14100e', 1, 0.001);
    lay('#ffffff', 0.34, 0.006, 0.2, 0.24);
  }

  // 大長臂猿的喉囊：唱歌時鼓起來（scale 由 pose 控制，不合併）
  let sac = null;
  if (s.sac) {
    sac = box(s.sac, hs * 0.6, hs * 0.6, hs * 0.6, hs * 0.5, -hs * 0.55, 0);
    sac.userData.dynamic = true;
    sac.userData.r = hs * 0.6;
    head.add(sac);
  }

  // 象鼻：一節節往下垂、越來越細，trunk 群組可以整條捲起來
  let trunk = null;
  if (s.trunk) {
    trunk = new THREE.Group();
    trunk.position.set(hs * 0.68, -hs * 0.08, 0);
    let node = trunk;
    for (let k = 0; k < 7; k++) {
      const r = hs * (0.25 - k * 0.022), seg = hs * 0.25;
      const j = new THREE.Group();
      if (k) j.position.y = -seg;
      j.add(part(BOXD, k % 2 ? s.color : l.eyeRing || s.trunkRing || s.color, r * 2, seg * 1.12, r * 1.85));
      j.rotation.z = k === 0 ? 0.32 : k > 4 ? 0.22 : -0.09; // 根部往前伸，鼻尖微微往前勾
      node.add(j);
      node = j;
    }
    // 噴水：鼻尖一束半透明的水柱，只在洗澡時出現
    const spray = new THREE.Mesh(CONE, new THREE.MeshStandardMaterial({ color: '#cfeefa', transparent: true, opacity: 0.7, emissive: '#7fd0e8', emissiveIntensity: 0.3 }));
    spray.scale.set(hs * 0.5, hs * 1.6, hs * 0.5);
    spray.position.y = -hs * 0.25 - hs * 0.8;
    spray.visible = false;
    node.add(spray);
    trunk.userData.spray = spray;
    head.add(trunk);
  }

  // 翅膀：收在身體兩側的一片，點牠時會拍動
  let wings = null;
  if (s.bird) wings = [1, -1].map((side) => {
    const { c, tip, bands, flipper } = l.wing, w = new THREE.Group(), z = side * u * 0.5;
    w.position.set(0, H * 0.3, side * W * 0.47);
    w.add(sculpt(u, flipper
      ? [E(-L * 0.08, -H * 0.24, z, L * 0.2, H * 0.4, 0.01, c), E(-L * 0.12, -H * 0.5, z, L * 0.13, H * 0.18, 0.01, c)]
      : [E(-L * 0.06, -H * 0.16, z, L * 0.36, H * 0.32, 0.01, c), C(-L * 0.2, -H * 0.12, z, -L * 0.56, -H * 0.2, z, H * 0.2, H * 0.07, c)],
    (x, y) => { let k = x < -L * 0.4 ? tip : null; for (const [t, bc] of bands || []) if (y + H * 0.16 < t * H) k = bc; return k; }, false));
    w.userData.side = side;
    body.add(w);
    return w;
  });

  // 尾巴（往 -y 長，再整條轉到往後的角度）
  let tail = null;
  if (l.tail && l.tail !== 'puff') {
    const t = l.tail, len = t.pts ? -t.pts.at(-1)[0] : s.tailLen, r0 = t.w || t.r[0], r1 = t.r ? t.r[1] : r0 * (t.bulb ? 0.6 : t.taper || 0.8), c = t.c || s.tailColor || s.color;
    tail = new THREE.Group();
    tail.position.set(-L * 0.45, s.tail === 'thick' ? 0 : H * 0.2, 0);
    s.tailAngle = t.snake ? -Math.PI / 2 : s.tailAngle ?? -0.4;
    tail.rotation.z = s.tailAngle;
    const n = t.snake ? 18 : 6, pts = t.pts ? t.pts.map(([y, x]) => [x, y, 0])
      : Array.from({ length: n + 1 }, (_, i) => { const f = i / n; return t.snake ? [0, -f * len, Math.sin((0.86 + L * 0.45 + f * len) * 5.6) * 0.27 * (1 - f * 0.5)] : [-(t.curl || 0) * len * 0.4 * f * f, -len * f, 0]; });
    const list = poly(pts, r0, r1, c, t.fz || 1), end = pts.at(-1);
    if (t.bulb) list.push(E(0, -len * 0.5, 0, r0 * t.bulb, len * 0.42, r0 * t.bulb, c));
    if (t.tuft && !t.cut) list.push(E(end[0], end[1], 0, r0 * 1.7, Math.max(0.07, len * 0.12), r0 * 1.7, t.tuft));
    tail.add(sculpt(Math.min(u, Math.max(r0 * 0.7, 0.024)), list, (x, y, z, k) => {
      if (t.bands && ((-y / len) * t.bands[1]) % 1 > 0.55) return t.bands[0];
      if (t.tip && -y > len * 0.82) return t.tip;
      if (t.cut && -y > len * t.cut) return t.tuft;
      return t.fn?.()(x, y, z, k);
    }, !t.snake));
    body.add(tail);
  }

  // 穿山甲睡覺時捲成一顆球
  let ball = null;
  if (s.ball) {
    ball = new THREE.Group();
    ball.add(sculpt(0.06, [E(0, 0, 0, 0.34, 0.31, 0.29, s.color, 2.2)], (x, y, z) => ((Math.floor(x / 0.06) + Math.floor((Math.abs(y) > 0.2 ? z : y) / 0.06)) & 1 ? '#5f452c' : '#94714a')));
    ball.position.y = 0.3;
    ball.visible = false;
    root.add(ball);
  }
  const sit = s.sitter ? sitPose(s) : null;
  return { root, rig, body, legs, head, headAt: head.position.clone(), sit, torso, tail, ball, wings, trunk, sac, spec: s };
}

const SIZE = 0.85; // 全部動物一起縮放（資料裡的 scale 再乘上這個）
const REACT = 1.6; // 點動物時的反應長度（秒）

function pose(a, st, t) {
  const s = a.spec;
  const move = Math.min(1, st.speed / s.speed);
  const react = st.react > 0 ? st.react / REACT : 0;
  // 紅鶴停下來時收起一隻腳
  const tuck = s.bird && !LOOK[s.look].stubby && !LOOK[s.look].noTuck && st.wait > 0 ? 1 - move : 0;
  const lie = s.sitter ? 0 : Math.max(st.restK, st.lieK || 0);
  const sit = s.sitter ? Math.max(st.restK, st.sitK) : 0;

  a.legs.forEach((lg, i) => {
    // 對角線兩兩同步（左前＋右後、右前＋左後）
    const ph = st.phase + (i === 0 || i === 3 ? 0 : Math.PI);
    const swing = Math.sin(ph) * 0.5 * move;
    const lift = Math.max(0, Math.cos(ph)) * move; // 往前擺的那半步把腳抬起來
    let hip = lg.baseHip + swing;
    let knee = lg.baseKnee - lift * 0.95;
    if (!lg.insect) {
      hip = lerp(hip, lg.hind ? 1.25 : -1.25, lie);
      knee = lerp(knee, lg.hind ? -2.3 : 2.3, lie);
    }
    if (sit) {
      hip = lerp(hip, lg.hind ? a.sit.hip : a.sit.arm, sit);
      knee = lerp(knee, lg.hind ? a.sit.knee : a.sit.elbow, sit);
    }
    // 跳躍時四腳收起來
    if (st.airK) {
      hip = lerp(hip, lg.hind ? 0.9 : -0.9, st.airK * 0.7);
      knee = lerp(knee, lg.hind ? -1.6 : 1.6, st.airK * 0.7);
    }
    // 浣熊洗東西：兩隻前腳在水邊輪流搓
    if (!lg.hind && st.washK) hip += Math.sin(t * 9 + i * Math.PI) * 0.45 * st.washK;
    if (i === 1 && tuck) {
      hip = lerp(hip, 0.5, tuck);
      knee = lerp(knee, -2.4, tuck);
    }
    lg.hip.rotation.z = hip;
    lg.knee.rotation.z = knee;
  });
  // 坐著時身體立起來（upright：狐獴、長臂猿幾乎直立），角度由 sitPose 算好
  const th = a.sit ? a.sit.th : 0;
  a.body.rotation.z = sit * th + (st.pitch || 0);
  // 打滾：躺下來左右翻；蹭背：身體貼著木樁前後磨
  a.body.rotation.x = Math.sin(t * 2.4 + st.seed) * 1.1 * (st.rollK || 0) + Math.sin(t * 6) * 0.14 * (st.scratchK || 0);
  // 長臂猿吊在樹枝上：身體直立、雙手往上抓樹枝、雙腳垂下，輕輕擺盪
  const hang = st.hangK || 0;
  if (hang) {
    a.body.rotation.z = lerp(a.body.rotation.z, Math.PI / 2, hang);
    a.body.rotation.x = Math.sin(t * 1.6 + st.seed) * 0.14 * hang;
    a.legs.forEach((lg) => {
      lg.hip.rotation.z = lerp(lg.hip.rotation.z, lg.hind ? -Math.PI / 2 + 0.15 : Math.PI / 2, hang);
      lg.knee.rotation.z = lerp(lg.knee.rotation.z, lg.hind ? -0.3 : 0, hang);
      // 盪著前進：兩手輪流往前抓
      if (!lg.hind && st.brachK) lg.hip.rotation.z += Math.sin(t * 3.2 + (lg === a.legs[0] ? 0 : Math.PI)) * 0.45 * st.brachK;
    });
  }
  const bounce = s.hop ? 0.9 * s.h : 0.04 * s.leg; // 兔子用跳的
  // 被點到時開心地跳兩下
  const jump = react ? Math.abs(Math.sin((1 - react) * Math.PI * 2)) * (s.h * 0.9 + 0.08) : 0;
  a.rig.position.y = -lie * (s.leg * 0.95 + s.h * 0.12) + sit * (a.sit ? a.sit.y : 0) + Math.abs(Math.sin(st.phase)) * bounce * move + jump;
  if (hang) {
    // 手掌剛好碰到樹枝：身體中心 + 前半身 + 整條手臂 = 樹枝高度
    const hangY = st.barY - (s.leg + s.h * 0.42) - s.len * 0.3 - (s.leg + s.h * 0.32) * (s.armLen || 1);
    a.rig.position.y = lerp(a.rig.position.y, hangY, hang);
  }
  a.head.rotation.z = -st.headDown * 0.65 - lie * 0.18 - sit * th + Math.sin(t * 0.9 + st.seed) * 0.05 + react * 0.25;
  a.head.rotation.y = Math.sin(t * 0.5 + st.seed * 3) * 0.3 * (1 - move) + Math.sin(t * 14) * 0.35 * react;
  // 站哨：頭左右來回張望
  if (st.alertK) a.head.rotation.y = lerp(a.head.rotation.y, Math.sin(t * 1.7 + st.seed) * 1.0 + Math.sin(t * 4.3) * 0.15, st.alertK);
  if (hang) a.head.rotation.z = lerp(a.head.rotation.z, -1.45, hang);
  if (a.sit) { // 坐著、吊著時頭移到肩膀上面，尾巴貼著地往後
    a.head.position.lerpVectors(a.headAt, a.sit.head, Math.max(sit, hang));
    if (a.tail) a.tail.rotation.z = lerp(s.tailAngle, a.sit.tail, sit);
  }
  // 吼猴吼叫：抬頭朝天
  if (st.howlK) a.head.rotation.z += 0.8 * st.howlK;
  if (a.sac) a.sac.scale.setScalar(a.sac.userData.r * (0.35 + (st.howlK || 0) * (1.25 + Math.sin(t * 6) * 0.15)));
  // 象鼻平常輕輕擺；洗澡時整條捲上來往背上噴水
  if (a.trunk) {
    const up = st.sprayK || 0;
    // 噴水時象鼻往前上方舉起，水柱朝前上方噴出去（往後捲會讓水柱穿過身體）
    a.trunk.rotation.z = Math.sin(t * 1.3 + st.seed) * 0.15 + up * 2.0;
    a.trunk.rotation.x = Math.sin(t * 0.9 + st.seed) * 0.12 * (1 - up);
    a.trunk.userData.spray.visible = up > 0.95;
    a.trunk.userData.spray.scale.y = s.head * (1.4 + Math.sin(t * 25) * 0.25);
  }
  // 紅鶴伸展時把翅膀張開，偶爾拍兩下
  const spread = (st.stretchK || 0) * (1.35 + Math.max(0, Math.sin(t * 9)) * 0.35);
  if (a.wings) {
    for (const w of a.wings) {
      // 負號才是往外張開（正的會轉進身體裡）
      w.rotation.x = -w.userData.side * (react ? 0.6 + Math.sin(t * 20) * 0.5 : spread);
      w.scale.y = 1 + (st.stretchK || 0) * 0.6; // 張開時翅膀看起來比較大
      if (s.flyer) {
        // 蝴蝶：飛的時候一直拍，停在花上時翅膀慢慢開合，休息時合起來豎直
        const fly = st.flyK || 0, beat = Math.abs(Math.sin(t * 11 + st.seed));
        const rest = 1.35 - Math.max(0, Math.sin(t * 0.8 + st.seed)) * 0.9;
        w.rotation.x = -w.userData.side * lerp(lerp(rest, 1.45, st.restK), -0.2 + beat * 1.3, fly); // 正的角度＝翅膀往上
      }
    }
  }
  // 紅鶴濾食：頭整個埋進水裡左右掃
  if (st.filterK) {
    a.head.rotation.z -= 0.9 * st.filterK;
    a.head.rotation.y = lerp(a.head.rotation.y, Math.sin(t * 3 + st.seed) * 0.6, st.filterK);
  }
  a.torso.scale.y = (1 + Math.sin(t * 2.2 + st.seed) * 0.025 * (0.4 + st.restK));
  if (a.tail) a.tail.rotation.x = Math.sin(t * (react ? 14 : 3) + st.seed) * (react ? 0.6 : 0.25) * (1 - st.restK);
  if (a.ball) {
    const curled = st.restK > 0.6;
    a.rig.visible = !curled;
    for (const m of a.skins || []) m.visible = !curled; // 合併後身體在 SkinnedMesh 裡，不在 rig 底下
    a.ball.visible = curled;
    a.ball.rotation.y = st.heading;
  }
}

// 展場造景的碰撞半徑（以造景的 s 縮放）；水池、草叢這類矮的東西可以踩過去
const PROP_R = {
  tree: 1, tallTree: 1.2, pine: 0.9, rock: 0.75, cliff: 1.9, mountain: 2.3, waterfall: 1.2, bamboo: 0.85, branch: 1, climb: 1.4,
  hut: 1.3, den: 1.35, termite: 0.7, trough: 0.9, post: 0.4, platform: 1.6, jump: 1.2, mound: 1.35, hangtree: 0.8,
  acacia: 2.2, baobab: 1.6, // 非洲的樹：用樹冠的半徑擋住，動物不會走到樹冠底下
};
function obstaclesOf(e, spec) {
  const out = [];
  for (const p of e.props || []) {
    if (p.type === 'jump' && spec.jumper) continue; // 迷你馬會跳過跨欄
    const [x, z] = p.at;
    if (p.type === 'log') {
      const len = p.len || 2.2, rot = p.rot || 0;
      for (const k of [-0.35, 0, 0.35]) out.push({ x: e.x + x - Math.cos(rot) * len * k, z: e.z + z + Math.sin(rot) * len * k, r: 0.45 });
    } else if (p.type === 'hay') {
      out.push({ x: e.x + x, z: e.z + z, r: 0.6 * (p.n || 2) });
    } else if (PROP_R[p.type]) {
      out.push({ x: e.x + x, z: e.z + z, r: PROP_R[p.type] * (p.s || 1) });
    }
  }
  return out;
}
// 把點推出所有障礙物外面（沿著圓周滑開，不會穿過去）
function pushOut(pos, obstacles, pad) {
  for (const o of obstacles) {
    const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), min = o.r + pad;
    if (d < min) {
      const k = d > 1e-4 ? min / d : 1;
      pos.x = o.x + (d > 1e-4 ? dx * k : min);
      pos.z = o.z + (d > 1e-4 ? dz * k : 0);
    }
  }
  return pos;
}
const inside = (pos, obstacles, pad) => obstacles.some((o) => Math.hypot(pos.x - o.x, pos.z - o.z) < o.r + pad);

// 展場裡可以互動的地形（世界座標）：
// climbs 石堆／沙丘一層層的平台、pools 水池和泥坑、burrows 洞口、hurdles 跨欄、mounds 白蟻丘
function habitatOf(e) {
  const H = { climbs: [], limbs: [], pools: [], burrows: [], hurdles: [], mounds: [], dusts: [], posts: [], troughs: [] };
  for (const p of e.props || []) {
    const x = e.x + p.at[0], z = e.z + p.at[1];
    if (p.type === 'crag') H.climbs.push({ x, z, tiers: p.tiers });
    else if (p.type === 'pond' || p.type === 'mud') H.pools.push({ x, z, rx: p.size[0], rz: p.size[1], mud: p.type === 'mud' });
    else if (p.type === 'burrows') for (const [hx, hz] of p.holes) H.burrows.push({ x: x + hx, z: z + hz });
    else if (p.type === 'jump') {
      const r = p.rot || 0;
      H.hurdles.push({ x, z, dx: Math.sin(r), dz: Math.cos(r), nx: Math.cos(r), nz: -Math.sin(r), w: (p.s || 1) * 1.2 });
    } else if (p.type === 'termite') H.mounds.push({ x, z, r: PROP_R.termite * (p.s || 1) });
    else if (p.type === 'perchtree') H.limbs.push({ x, z, ex: x + p.to[0], ez: z + p.to[1], h: p.h || 3, w: 0.9 });
    else if (p.type === 'dust') H.dusts.push({ x, z, rx: p.size[0], rz: p.size[1] });
    else if (p.type === 'post') H.posts.push({ x, z, r: PROP_R.post });
    else if (p.type === 'trough') H.troughs.push({ x, z, r: PROP_R.trough });
  }
  return H;
}
function groundAt(H, x, z) {
  let y = 0;
  for (const c of H.climbs) {
    const d = Math.hypot(x - c.x, z - c.z);
    for (const [r, h] of c.tiers) if (d < r && h > y) y = h;
  }
  // 樹枝：離樹幹到枝端這條線夠近就算站在樹枝上
  for (const l of H.limbs) {
    const dx = l.ex - l.x, dz = l.ez - l.z, L2 = dx * dx + dz * dz;
    const k = Math.max(0, Math.min(1, ((x - l.x) * dx + (z - l.z) * dz) / L2));
    if (Math.hypot(x - l.x - dx * k, z - l.z - dz * k) < l.w && l.h > y) y = l.h;
  }
  return y;
}
const poolAt = (H, x, z) => H.pools.find((p) => ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 0.8);
const inPool = (p, R, k = 0.6) => {
  const ang = R() * Math.PI * 2, r = Math.sqrt(R()) * k;
  return { x: p.x + Math.cos(ang) * p.rx * r, z: p.z + Math.sin(ang) * p.rz * r };
};

export async function spawnAnimals(scene, data) {
  const R = rng(23);
  const herd = [];
  const tops = new Map(); // 每種動物站著時的高度，名牌放在牠頭上
  const box = new THREE.Box3();
  for (const info of data.animals) {
    await breathe();
    const e = info.enclosure;
    for (let i = 0; i < 1; i++) { // 每種動物只放一隻（使用者：動物不要有複數）
      const spec = { ...SPECIES[info.model] };
      const a = buildAnimal(spec, R);
      a.root.scale.setScalar((info.scale || 1) * SIZE * (0.94 + R() * 0.12));
      scene.add(a.root);
      if (!tops.has(info.id)) {
        a.root.updateMatrixWorld(true);
        tops.set(info.id, box.setFromObject(a.root).max.y);
      }
      // 整隻合併成一個 SkinnedMesh（身體會呼吸縮放，拿身體本身當骨頭）；穿山甲捲起來的球平常藏著，另外合併
      a.skins = skinRig(a.root, { self: (m) => m === a.torso, exclude: (o) => o === a.ball });
      if (a.ball) bakeRig(a.ball);

      const obstacles = obstaclesOf(e, spec);
      const hab = habitatOf(e);
      const pad = spec.len * a.root.scale.x * 0.3; // 動物身體的半徑（大概）
      const roam = e.roam || 0.35; // 動物放大很多，活動範圍收在展場中間
      const randomPoint = () => {
        for (let k = 0; k < 24; k++) {
          const ang = R() * Math.PI * 2, r = Math.sqrt(R()) * roam;
          const p = { x: e.x + Math.cos(ang) * e.rx * r, z: e.z + Math.sin(ang) * e.rz * r };
          if (!inside(p, obstacles, pad)) return p;
        }
        return { x: e.x, z: e.z };
      };
      // 依展場地形挑目的地：山羊爬石堆、水獺下水、野豬滾泥巴、狐獴鑽洞或站哨、迷你馬跳跨欄
      // 站到某個造景旁邊（朝展場中心那一側），身體剛好貼著
      const beside = (o, k = 0.95) => {
        const dx = e.x - o.x, dz = e.z - o.z, dl = Math.hypot(dx, dz) || 1;
        return { x: o.x + (dx / dl) * (o.r + pad * k), z: o.z + (dz / dl) * (o.r + pad * k) };
      };
      const pickTask = (st) => {
        if (spec.arboreal && hab.limbs.length && R() < 0.45) {
          // 先走到樹幹爬上去，再沿著樹枝走到枝端趴著
          const l = hab.limbs[Math.floor(R() * hab.limbs.length)];
          return { task: 'trunk', p: { x: l.x, z: l.z }, then: { x: lerp(l.x, l.ex, 0.75), z: lerp(l.z, l.ez, 0.75) } };
        }
        if (spec.bounder && R() < 0.35) {
          // 跳躍奔跑到展場另一頭
          const ang = Math.atan2(st.pos.z - e.z, st.pos.x - e.x) + Math.PI + (R() - 0.5) * 0.8;
          return { task: 'bound', p: { x: e.x + Math.cos(ang) * e.rx * 0.5, z: e.z + Math.sin(ang) * e.rz * 0.5 } };
        }
        if (spec.washer && R() < 0.35) {
          // 走到水池邊（靠近自己的那一側），面向水面
          const w = hab.pools.find((q) => !q.mud);
          if (w) {
            const dx = st.pos.x - w.x, dz = st.pos.z - w.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
            const r = 1 / Math.hypot(ux / w.rx, uz / w.rz) + pad * 0.4;
            return { task: 'wash', p: { x: w.x + ux * r, z: w.z + uz * r }, look: { x: w.x, z: w.z } };
          }
        }
        if (spec.filter && R() < 0.5) {
          const w = hab.pools.find((q) => !q.mud);
          if (w && R() < 0.65) return { task: 'filter', p: inPool(w, R, 0.5) };
          return { task: 'stretch', p: randomPoint() };
        }
        if (spec.howl && R() < 0.3) return { task: 'howl', p: randomPoint() };
        if (spec.roller && hab.dusts.length && R() < 0.4) return { task: 'roll', p: inPool(hab.dusts[0], R, 0.3) };
        if (spec.scratcher) {
          const k = R();
          if (k < 0.25 && hab.posts.length) return { task: 'scratch', p: beside(hab.posts[0], 1.02) };
          if (k < 0.5 && hab.troughs.length) return { task: 'eat', p: beside(hab.troughs[0]) };
        }
        if (spec.climber && hab.climbs.length && R() < 0.6) {
          const c = hab.climbs[Math.floor(R() * hab.climbs.length)];
          const ti = R() < 0.55 ? c.tiers.length - 1 : Math.floor(R() * c.tiers.length);
          const [r] = c.tiers[ti], ang = R() * Math.PI * 2, rr = ti === c.tiers.length - 1 ? R() * r * 0.4 : r * (0.6 + R() * 0.25);
          return { task: ti === c.tiers.length - 1 ? 'summit' : null, p: { x: c.x + Math.cos(ang) * rr, z: c.z + Math.sin(ang) * rr } };
        }
        if (spec.burrow && hab.burrows.length) {
          const k = R();
          if (k < 0.35) return { task: 'dive', p: { ...hab.burrows[Math.floor(R() * hab.burrows.length)] } };
          if (k < 0.65 && hab.climbs.length) {
            const c = hab.climbs[0];
            return { task: 'summit', p: { x: c.x + (R() - 0.5) * 0.6, z: c.z + (R() - 0.5) * 0.6 } };
          }
        }
        if (spec.swim && R() < 0.5) {
          const w = hab.pools.filter((p) => !p.mud);
          if (w.length) return { task: null, p: inPool(w[Math.floor(R() * w.length)], R) };
        }
        if (spec.wallow && R() < 0.4) {
          const m = hab.pools.filter((p) => p.mud);
          if (m.length) return { task: 'wallow', p: inPool(m[Math.floor(R() * m.length)], R, 0.4) };
        }
        if (spec.dig && hab.mounds.length && R() < 0.45) {
          const m = hab.mounds[Math.floor(R() * hab.mounds.length)];
          return { task: 'dig', p: beside(m) };
        }
        if (spec.jumper && hab.hurdles.length && R() < 0.45) {
          const hd = hab.hurdles[0], side = R() < 0.5 ? 1 : -1, off = spec.len * a.root.scale.x * 0.9;
          return { task: 'runup', p: { x: hd.x + hd.nx * off * side, z: hd.z + hd.nz * off * side }, then: { x: hd.x - hd.nx * off * side, z: hd.z - hd.nz * off * side } };
        }
        return { task: null, p: randomPoint() };
      };
      // 休息點在窩的前方（朝展場中心），才不會被窩擋住
      const dl = Math.hypot(e.den[0], e.den[1]) || 1;
      const back = Math.min(dl * 0.6, 1.6);
      const den = {
        x: e.x + e.den[0] * (1 - back / dl) + Math.cos(i * 2.4) * 0.7 * Math.min(i, 1),
        z: e.z + e.den[1] * (1 - back / dl) + Math.sin(i * 2.4) * 0.7 * Math.min(i, 1),
      };
      pushOut(den, obstacles, pad);
      // 狐獴晚上躲進洞裡
      if (spec.burrow && hab.burrows.length) Object.assign(den, hab.burrows[i % hab.burrows.length]);
      // 無尾熊的窩在樹枝上（靠樹幹那一段），休息時就趴在樹上睡
      if (spec.treeDen && hab.limbs.length) {
        const l = hab.limbs[i % hab.limbs.length];
        Object.assign(den, { x: lerp(l.x, l.ex, 0.55), z: lerp(l.z, l.ez, 0.55) });
      }
      const st = {
        pos: randomPoint(), heading: R() * 6.28, target: randomPoint(), wait: R() * 3, graze: false,
        speed: 0, phase: 0, restK: 0, sitK: 0, headDown: 0, seed: R() * 10, started: false,
      };
      st.react = 0; st.stuck = 0; st.gy = groundAt(hab, st.pos.x, st.pos.z); st.sinkK = 0;
      if (spec.hanger && e.bar) {
        st.barPoint = { x: e.x + e.bar.at[0], z: e.z + e.bar.at[1] };
        st.barY = (e.bar.y - FLOOR) / a.root.scale.x;
      }
      herd.push({ a, st, info, den, randomPoint, pickTask, hab, obstacles, pad, base: groundY(e.x, e.z) }); // base：展場所在的地面高度
    }
  }

  // 遠景的動物群（非洲草原上的斑馬群）：只是擺著的造景，不會動、不能點，有的低頭吃草
  for (const hd of []) { // 停用：每種動物只放一隻，草原上不再擺斑馬群（資料留在 layout.herds）
    const R2 = rng(hd.seed || 5);
    for (let k = 0; k < hd.n; k++) {
      const a = buildAnimal({ ...SPECIES[hd.model] }, R2);
      const ang = R2() * Math.PI * 2, r = Math.sqrt(R2()) * hd.r;
      const x = hd.x + Math.cos(ang) * r, z = hd.z + Math.sin(ang) * r;
      a.root.scale.setScalar((hd.scale || 5) * SIZE * (0.85 + R2() * 0.25));
      a.root.position.set(x, groundY(x, z) + FLOOR, z);
      a.root.rotation.y = (hd.ry || 0) + (R2() - 0.5) * 0.9;
      if (R2() < 0.5) a.head.rotation.z = -0.65;
      bakeRig(a.root);
      scene.add(a.root);
    }
  }

  // 晚上所有動物一起亮起來：動物用自己的一份材質（和場景共用的材質分開），晚上加一點同色的自發光
  const glow = new Map(), skinGlow = new Set();
  for (const h of herd) h.a.root.traverse((o) => {
    if (o.material?.userData.glow) { skinGlow.add(o.material.userData.glow); return; } // 合併後的動物：自發光用頂點色（見 util.js 的 skinRig）
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return;
    if (!glow.has(o.material)) glow.set(o.material, o.material.clone());
    o.material = glow.get(o.material);
  });
  return {
    tops,
    herd, // 開發用（?debug）
    setNight(on) {
      for (const m of glow.values()) { m.emissive.copy(m.color); m.emissiveIntensity = on ? 0.55 : 0; }
      for (const u of skinGlow) u.value = on ? 0.55 : 0;
    },
    // 點到動物：轉頭看鏡頭、跳兩下、搖頭擺尾（睡著的也會醒來一下）
    poke(id, cam) {
      for (const h of herd) if (h.info.id === id) { h.st.react = REACT; h.st.look = { x: cam.x, z: cam.z }; }
    },
    update(dt, t, slot) {
      for (const h of herd) {
        const { a, st, info, den } = h;
        const s = a.spec;
        const active = info.active.includes(slot);
        // 第一次載入時直接就位，不要看到所有動物同時走回窩
        if (!st.started) {
          st.started = true;
          if (!active) { st.pos = { ...den }; st.restK = 1; st.gy = groundAt(h.hab, den.x, den.z); }
        }

        const goal = active ? st.target : den;
        const dx = goal.x - st.pos.x, dz = goal.z - st.pos.z;
        const dist = Math.hypot(dx, dz);
        let want = 0;
        if (st.react > 0) {
          st.react = Math.max(0, st.react - dt);
          st.restK = approach(st.restK, 0, dt * 4);
          const d = angleDiff(Math.atan2(-(st.look.z - st.pos.z), st.look.x - st.pos.x), st.heading);
          st.heading += Math.max(-dt * 5, Math.min(dt * 5, d));
          if (!st.react && active) st.wait = 1;
        } else if (!active) {
          if (dist > 0.3 && st.restK < 0.05) want = s.speed * 0.7;
          else st.restK = approach(st.restK, 1, dt * 0.8);
        } else if (st.restK > 0.01) {
          st.restK = approach(st.restK, 0, dt * 1.2);
        } else if (st.wait > 0) {
          st.wait -= dt;
        } else if (dist < 0.3 && st.diving) {
          // 從另一個洞口鑽出來，先站起來張望一下
          const b = h.hab.burrows.filter((q) => Math.hypot(q.x - st.pos.x, q.z - st.pos.z) > 1);
          const out = b.length ? b[Math.floor(R() * b.length)] : st.pos;
          st.pos = { x: out.x, z: out.z }; st.target = { ...st.pos };
          st.heading = R() * 6.28;
          st.diving = false; st.alert = true; st.graze = false;
          st.wait = 2.5 + R() * 2.5;
        } else if (dist < 0.3 && st.task) {
          const tk = st.task;
          st.task = null;
          if (tk === 'dive') { st.diving = true; st.wait = 2.5 + R() * 3; }
          else if (tk === 'summit') { st.alert = true; st.graze = false; st.wait = 4 + R() * 4; }
          else if (tk === 'wallow') { st.lying = true; st.wait = 5 + R() * 5; }
          else if (tk === 'dig') { st.graze = true; st.wait = 3 + R() * 3; }
          else if (tk === 'runup') { st.target = st.then; st.task = 'land'; st.wait = 0.4; }
          else if (tk === 'trunk') { st.target = st.then; st.task = 'lounge'; st.wait = 0.3; }
          else if (tk === 'lounge') { st.lying = true; st.wait = 6 + R() * 6; }
          else if (tk === 'roll') { st.lying = st.rolling = true; st.wait = 5 + R() * 4; }
          else if (tk === 'scratch') { st.scratching = true; st.graze = false; st.wait = 4 + R() * 3; }
          else if (tk === 'eat') { st.graze = true; st.wait = 4 + R() * 3; }
          else if (tk === 'wash') { st.washing = st.graze = true; st.wait = 5 + R() * 3; st.heading = Math.atan2(-(st.look.z - st.pos.z), st.look.x - st.pos.x); }
          else if (tk === 'filter') { st.filtering = st.graze = true; st.wait = 4 + R() * 4; }
          else if (tk === 'howl') { st.howling = true; st.graze = false; st.wait = 3 + R() * 2; }
          else if (tk === 'stretch') { st.stretching = true; st.graze = false; st.wait = 2.5 + R() * 1.5; }
          else st.wait = 1 + R() * 2;
        } else if (dist < 0.3) {
          st.alert = st.lying = st.rolling = st.scratching = st.washing = st.filtering = st.stretching = st.howling = false;
          if (st.hangGo && !st.hanging) {
            // 走到樹枝下：盪上去吊一陣子
            st.hanging = true;
            st.wait = 6 + R() * 6;
          } else {
            st.hanging = false;
            st.hangGo = !!st.barPoint && R() < 0.5;
            st.wait = st.hangGo ? 0.3 : 1.5 + R() * 4.5;
            st.graze = R() < 0.55;
            if (st.hangGo) st.target = { ...st.barPoint };
            else {
              const k = h.pickTask(st);
              st.target = k.p; st.task = k.task; st.then = k.then; st.look = k.look;
              if (k.task) st.graze = false;
            }
          }
        } else {
          want = st.task === 'bound' ? s.speed * 1.8 : s.speed;
        }
        if (!active) { st.hanging = st.hangGo = st.diving = st.alert = st.lying = st.rolling = st.scratching = st.washing = st.filtering = st.stretching = st.howling = false; st.task = null; }
        if (st.react > 0) st.alert = false;
        st.alertK = approach(st.alertK || 0, st.alert && st.wait > 0 ? 1 : 0, dt * 2);
        st.lieK = approach(st.lieK || 0, st.lying && st.wait > 0 ? 1 : 0, dt * 1.2);
        st.rollK = approach(st.rollK || 0, st.rolling && st.wait > 0 && st.lieK > 0.8 ? 1 : 0, dt * 1.5);
        st.scratchK = approach(st.scratchK || 0, st.scratching && st.wait > 0 ? 1 : 0, dt * 2);
        st.washK = approach(st.washK || 0, st.washing && st.wait > 0 ? 1 : 0, dt * 2);
        st.filterK = approach(st.filterK || 0, st.filtering && st.wait > 0 ? 1 : 0, dt * 1.5);
        st.howlK = approach(st.howlK || 0, st.howling && st.wait > 0 ? 1 : 0, dt * 2.5);
        st.stretchK = approach(st.stretchK || 0, st.stretching && st.wait > 0 ? 1 : 0, dt * 3);
        // 長臂猿吊上樹枝後，沿著樹枝一手換一手來回盪
        const brach = st.hanging && st.hangK > 0.9 && st.wait > 0.8;
        st.brachK = approach(st.brachK || 0, brach ? 1 : 0, dt * 1.5);
        if (st.brachK > 0) {
          st.swingPh = (st.swingPh || 0) + dt * 0.7 * st.brachK;
          const vx = Math.cos(st.swingPh);
          st.pos.x = st.barPoint.x + Math.sin(st.swingPh) * 2.2;
          st.target = { ...st.pos };
          st.heading = approach(st.heading, vx >= 0 ? 0 : Math.PI, dt * 3);
        }
        st.hangK = approach(st.hangK || 0, st.hanging ? 1 : 0, dt * 0.9);
        st.headDown = approach(st.headDown, active && st.wait > 0 && st.graze && !st.hanging ? 1 : 0, dt * 2);
        st.sitK = approach(st.sitK, s.sitter && active && st.wait > 0 && !st.hanging ? 1 : 0, dt * 2);
        if (st.alert) st.headDown = 0;
        st.speed = approach(st.speed, want, dt * 3);

        const scale = a.root.scale.x;
        if (st.speed > 0.01) {
          const d = angleDiff(Math.atan2(-dz, dx), st.heading);
          st.heading += Math.max(-dt * 2.5, Math.min(dt * 2.5, d));
          const step = st.speed * Math.sqrt(scale) * 0.9 * dt * Math.max(0, Math.cos(d)); // 大隻的走慢一點，不會滑來滑去
          const ox = st.pos.x, oz = st.pos.z;
          st.pos.x += Math.cos(st.heading) * step;
          st.pos.z -= Math.sin(st.heading) * step;
          if (st.gy < 1.5) pushOut(st.pos, h.obstacles, h.pad); // 在樹枝、石堆上面就不會撞到地上的造景
          st.phase += (step / (s.leg * scale * 1.1)) * Math.PI;
          // 被造景卡住走不動時，換一個目的地
          const moved = Math.hypot(st.pos.x - ox, st.pos.z - oz);
          st.stuck = moved < step * 0.25 ? st.stuck + dt : 0;
          if (st.stuck > 1.2) {
            st.stuck = 0;
            if (active) { st.target = h.randomPoint(); st.task = null; st.wait = 0.5; } else { den.x = st.pos.x; den.z = st.pos.z; }
          }
        }
        // 地面高度：爬上石堆時一階一階跳上去，跨欄時跳過去
        const gy = groundAt(h.hab, st.pos.x, st.pos.z);
        if (!st.hop) {
          if (s.arboreal && gy - st.gy > 1) st.hop = { t: 0, dur: 0.6 + (gy - st.gy) * 0.3, y0: st.gy, y1: gy, peak: 0.15, climb: true };
          else if (Math.abs(gy - st.gy) > 0.15) st.hop = { t: 0, dur: 0.42 + Math.abs(gy - st.gy) * 0.06, y0: st.gy, y1: gy, peak: Math.abs(gy - st.gy) * 0.45 + 0.5 };
          else st.gy = gy;
          if (!st.hop && st.task === 'bound' && st.speed > s.speed) st.hop = { t: 0, dur: 0.55, y0: st.gy, y1: st.gy, peak: s.leg * scale * 0.45 };
          if (s.jumper && st.speed > s.speed * 0.5) {
            for (const hd of h.hab.hurdles) {
              const rx = st.pos.x - hd.x, rz = st.pos.z - hd.z;
              const d = rx * hd.nx + rz * hd.nz, along = rx * hd.dx + rz * hd.dz;
              const toward = (Math.cos(st.heading) * hd.nx - Math.sin(st.heading) * hd.nz) * Math.sign(d) < -0.3;
              if (toward && Math.abs(d) < 1.3 && Math.abs(along) < hd.w * 1.6) st.hop = { t: 0, dur: 0.75, y0: st.gy, y1: st.gy, peak: 1.6 };
            }
          }
        }
        let y = st.gy;
        if (st.hop) {
          st.hop.t += dt;
          const k = Math.min(1, st.hop.t / st.hop.dur);
          y = lerp(st.hop.y0, st.hop.y1, st.hop.climb ? k * k * (3 - 2 * k) : k) + Math.sin(k * Math.PI) * st.hop.peak;
          // 爬樹時身體朝上、四腳抓著樹幹；一般跳躍四腳收起來
          st.pitch = st.hop.climb ? Math.min(1, Math.sin(k * Math.PI) * 2) * 1.2 : 0;
          st.airK = st.hop.climb ? 0 : Math.sin(k * Math.PI);
          if (k >= 1) { st.gy = st.hop.y1; st.hop = null; st.airK = st.pitch = 0; }
        }
        // 下水只露出背和頭；滾泥巴陷下去一點；鑽洞整隻不見
        const body = (s.leg + s.h * 0.5) * scale;
        const pool = poolAt(h.hab, st.pos.x, st.pos.z);
        const sinkTo = st.diving || (s.burrow && !active && dist < 0.5 && st.restK > 0.5) ? (s.leg + s.h) * scale * 1.6
          : pool && !pool.mud && s.swim ? Math.max(0, body * s.swim - (s.sitter ? 0 : st.restK * (s.leg * 0.95 + s.h * 0.12) * scale)) // 趴下時身體已經低了，少沉一點，背才會露出水面
          : pool && pool.mud && st.lieK > 0.1 ? body * 0.15 * st.lieK : 0;
        // 大象在水裡停下來時，用鼻子往背上噴水
        st.sprayK = approach(st.sprayK || 0, s.sprayer && active && pool && !pool.mud && st.wait > 0 && Math.sin(t * 0.8 + st.seed) > -0.2 ? 1 : 0, dt * 1.5);
        st.sinkK = approach(st.sinkK, sinkTo, dt * (st.diving ? 3.5 : 2) * Math.max(1, body));
        // 蝴蝶：活動時在花叢上方忽高忽低地飛，休息時停在地上
        st.flyK = approach(st.flyK || 0, s.flyer && active && st.restK < 0.1 && !(st.wait > 0 && Math.sin(t * 0.3 + st.seed) > 0.3) ? 1 : 0, dt * 0.8);
        const flyY = s.flyer ? st.flyK * (1.6 + Math.sin(t * 1.9 + st.seed) * 0.6 + Math.sin(t * 5.3 + st.seed * 2) * 0.15) * a.root.scale.x * 0.35 : 0;
        a.root.position.set(st.pos.x, h.base + FLOOR + y - st.sinkK + flyY, st.pos.z);
        a.root.rotation.y = st.heading;
        pose(a, st, t);
      }
    },
  };
}

export { SPECIES, buildAnimal, pose }; // 開發用：dev/lineup.html 一次排出所有動物
