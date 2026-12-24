// PulsoIcon（https://pulsoicon.com）：用 pulsoicon-core 的 iconFrame 產生 <svg>，playIcon 在滑過／聚焦按鈕時播動畫
// （會尊重系統的「減少動態」）。每個 icon 是獨立模組，只 import 用到的那幾個
import { iconFrame } from 'pulsoicon-core/frame.js';
import { playIcon } from 'pulsoicon-core/dom.js';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;
function build(f) {
  const el = document.createElementNS(NS, f.tag);
  for (const [k, v] of Object.entries(f.attrs)) el.setAttribute(k, v);
  for (const c of f.children) el.append(build(c));
  return el;
}
// 回傳一個 <svg>（aria-hidden），放進按鈕裡；滑過或聚焦那個按鈕時 icon 會動
export function pulso(data, { size = 18, strokeWidth = 2, className = '' } = {}) {
  const frame = iconFrame(data, { size, strokeWidth, className, maskId: `pi${++uid}` });
  const svg = build(frame);
  svg.setAttribute('aria-hidden', 'true');
  // 先放進畫面再綁動畫（playIcon 要找最近的按鈕當觸發點）
  queueMicrotask(() => { if (svg.isConnected) playIcon(svg, frame); });
  return svg;
}
