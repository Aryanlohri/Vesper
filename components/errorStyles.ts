// Shared with the script-free document renderer. Keep all assets local to the page.
export const errorStyles = `
/* Embedded because the proxy and the global boundary can render without any app assets. */
.vs-error {
  --dial: clamp(116px, min(32vw, 36svh), 310px);
  --ink: var(--text, #f7f2ea);
  --accent: var(--phosphor, #f1e1ca);
  --ground: var(--bg, #070606);
  --dust: var(--glow-rgb, 232, 194, 148);
  --serif: var(--font-heading, Georgia, serif);
  position: relative;
  isolation: isolate;
  overflow: clip;
  min-height: calc(100svh - 174px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: clamp(22px, 3.4svh, 68px) 18px clamp(32px, 5svh, 78px);
  gap: clamp(20px, 3svh, 38px);
  text-align: center;
  font: 400 1rem/1.5 var(--font-sans, system-ui, sans-serif);
  color: var(--ink);
}
.vs-error, .vs-error * { box-sizing: border-box; }
.vs-error + .mini-foot { margin-top: 0; }
body:has(.vs-error) .obs-focus-btn { display: none; }
.vs-error.vs-standalone {
  min-height: 100svh;
  background: var(--ground);
  padding-top: 78px;
  --border-strong: #ffffff38;
  --serif: "Times New Roman", Georgia, serif;
}
@media (prefers-color-scheme: light) {
  .vs-standalone {
    --ink: #121417;
    --accent: #272321;
    --ground: #f5f3ee;
    --dust: 18,20,23;
    --text-secondary: #444348;
  }
  .vs-error.vs-standalone { --border-strong: #15141338; }
}
.vs-brand {
  position: absolute;
  top: 22px;
  font: 400 1.4rem var(--serif);
  color: inherit;
  letter-spacing: -.05em;
  text-decoration: none;
}
.vs-chart {
  width: 100%;
  height: var(--dial);
  flex: none;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  user-select: none;
  animation: vs-map-in 720ms cubic-bezier(.22,1,.36,1) backwards;
}
.vs-chart::before {
  position: absolute;
  content: "";
  width: min(170vw, calc(4 * var(--dial)));
  height: calc(var(--dial) * 1.8);
  background: radial-gradient(ellipse, rgba(var(--dust),.115), rgba(var(--dust),.032) 40%, transparent 68%);
}
.vs-sky {
  position: absolute;
  width: calc(var(--dial) * 3.52);
  color: var(--accent);
  pointer-events: none;
}
.vs-flare { animation: vs-pulse 4.8s ease-in-out infinite alternate; }
.vs-flare:nth-child(odd) { animation-delay: -3s; }
.vs-digit {
  position: relative;
  font: 400 calc(var(--dial) * .93)/1 var(--serif);
  font-variant-numeric: lining-nums;
  color: var(--ink);
  width: calc(var(--dial) * .54);
  flex: none;
  background: linear-gradient(160deg, var(--ink) 29%, var(--accent) 63%, color-mix(in srgb, var(--accent), var(--ground) 48%));
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.vs-dial {
  width: var(--dial);
  height: var(--dial);
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
}
.vs-index {
  position: absolute;
  inset: 6%;
  border-radius: 50%;
  border: 1px solid rgba(var(--dust),.16);
  animation: vs-revolve 54s linear infinite;
}
.vs-index::before {
  position:absolute;
  content:"";
  inset: -5%;
  border-radius: 50%;
  background: repeating-conic-gradient(currentColor 0 .38deg, transparent .38deg 3deg);
  mask-image: radial-gradient(closest-side, transparent 96%, black 96.5%);
  opacity: .32;
}
.vs-index::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 0;
  width: clamp(4px, .5vw, 7px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: currentColor;
  transform: translate(-50%,-56%);
  box-shadow: 0 0 5px var(--accent), 0 0 16px rgba(var(--dust),.55);
}
.vs-dial .wl-moon { position: absolute; inset: 0; }
.vs-dial .wl-moon__canvas { transition: opacity 320ms ease; }
.vs-dial .wl-moon__canvas:not([data-rendered]) { opacity: 0; }
.vs-planet {
  position: absolute;
  inset: 19%;
  border-radius: 50%;
  background: var(--ground);
  box-shadow: inset 2px 1px 2px rgba(var(--dust),.7), inset 9px 6px 24px rgba(var(--dust),.16), 0 0 24px rgba(var(--dust),.13);
  transition: opacity 320ms ease;
}
.vs-planet::before {
  content:"";
  position:absolute;
  inset:0;
  border-radius:inherit;
  background: radial-gradient(circle, var(--accent) .8px, transparent 1.2px) 0 0/3px 3px;
  mask-image: radial-gradient(ellipse at 14% 20%, black, transparent 74%);
  transform: rotate(-24deg);
}
.vs-planet::after {
  content:"";
  position:absolute;
  inset: 34% -25%;
  border: 1px solid rgba(var(--dust),.55);
  border-top-color:transparent;
  transform:rotate(-18deg);
  border-radius:50%;
}
.vs-dial:has(canvas[data-rendered]) .vs-planet { opacity: 0; }
.vs-message {
  max-width: 100%;
  animation: vs-text-in 560ms cubic-bezier(.22,1,.36,1) 90ms backwards;
}
.vs-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  color: var(--accent);
  font: 500 .7rem/1.5 var(--mono, monospace);
  text-transform: uppercase;
  letter-spacing: .22em;
}
.vs-status::before, .vs-status::after {
  content: "";
  width: 52px;
  height: 1px;
  background: linear-gradient(to right,transparent, currentColor);
  opacity: .6;
}
.vs-status::after { transform: scaleX(-1); }
.vs-message h1 {
  font: 400 clamp(2.85rem, min(6.3vw,9svh), 5.5rem)/1.04 var(--serif);
  letter-spacing: -.036em;
  margin: 13px 0 14px;
  text-wrap: balance;
}
.vs-message em {
  color: var(--accent);
  font-style: italic;
}
.vs-message p {
  max-width: 40ch;
  margin: 0 auto;
  text-wrap: balance;
  font-size: clamp(.91rem,1.23vw,1.02rem);
  color: var(--text-secondary,#cfc5b8);
  line-height: 1.6;
}
.vs-recovery {
  display:flex;
  justify-content:center;
  flex-wrap:wrap;
  gap: 10px;
  margin-top:clamp(22px,3.8svh,34px);
}
.vs-recovery :is(a,button) {
  min-height: 46px;
  padding: 0 clamp(12px,2vw,21px);
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: rgba(var(--dust), .045);
  display: inline-flex;
  justify-content:center;
  align-items:center;
  gap: 9px;
  text-decoration:none;
  color:var(--ink);
  font: 500 .88rem/1.25 var(--font-sans,system-ui,sans-serif);
  cursor:pointer;
  transition: transform .3s ease, box-shadow .3s ease, border-color .2s ease;
}
.vs-recovery > :first-child { color: var(--ground); background:var(--ink); border-color:transparent; }
.vs-recovery svg { transition: transform .32s cubic-bezier(.22,1,.36,1); }
.vs-recovery :is(button,a):hover {
  border-color: var(--accent);
  box-shadow: 0 6px 22px rgba(var(--dust),.09);
  transform: translateY(-2px);
}
.vs-recovery a[href="/"]:hover svg { transform:translateX(-3px); }
.vs-recovery button:hover svg { transform:rotate(-45deg); }
.vs-error :focus-visible { outline: 2px solid var(--accent); outline-offset: 5px; }
.vs-recovery :is(button,a):active { transform: scale(.975); }
@keyframes vs-map-in { from { opacity: 0; transform: scale(.96); } }
@keyframes vs-text-in { from { opacity:0; transform: translateY(9px); } }
@keyframes vs-revolve { from { transform:rotate(30deg); } to { transform:rotate(390deg); } }
@keyframes vs-pulse { from { opacity:.4; } to {opacity:1;} }
@media(max-width:960px) {
  .vs-error { min-height: calc(100svh - 148px); }
  .vs-error + .mini-foot { margin-top: 88px; }
}
@media(max-width:640px) {
  .vs-error { --dial: clamp(122px,min(41vw,29svh),200px); padding-inline: 14px; }
  .vs-message h1 { font-size:clamp(2.55rem,12vw,3.6rem); }
  .vs-sky { width: calc(var(--dial) * 3.37); }
  .vs-recovery :is(a,button) { gap: 6px; font-size: .83rem; }
  .vs-error + .mini-foot { padding-bottom: 36px; }
  .vs-standalone .vs-message h1 { font-size: clamp(2.2rem, 10vw, 3.5rem); }
  .vs-standalone .vs-digit { font-size: calc(var(--dial) * .87); }
}
@media(max-height:520px) {
  .vs-error { --dial: 108px; gap: 12px; padding-block: 18px 38px; }
  .vs-message h1 { font-size: 2.4rem; margin:6px 0; }
  .vs-recovery { margin-top:14px; }
}
@media(min-width:540px) and (max-height:520px) {
  .vs-error:not(.vs-standalone) {
    --dial: min(17vw, 36svh);
    display:grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
    padding: 8px 20px 16px;
    gap: 18px;
    max-width: 1040px;
    margin: auto;
  }
  .vs-chart { overflow: visible; }
  .vs-sky { width: min(100%, calc(3.3 * var(--dial))); }
  .vs-message { position: relative; }
  .vs-message h1 { font-size: clamp(1.85rem, 4.8vw, 2.5rem); }
  .vs-message p { font-size: .86rem; }
  .vs-recovery :is(a,button) { padding-inline: 10px; font-size: .79rem; gap: 5px; }
  .vs-error.vs-standalone { padding-top: 16px; }
  .vs-standalone .vs-brand { top: 12px; left: 18px; }
}
@media(prefers-reduced-motion:reduce) {
  .vs-error *, .vs-error *::before, .vs-error *::after { animation:none!important; transition:none!important; }
}
@media(forced-colors:active) {
  .vs-digit { background:none; -webkit-text-fill-color:currentColor; }
}
`;
