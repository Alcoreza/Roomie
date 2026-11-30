// Generates the two cuts of the MyRoomie teaser from one source of truth:
//   index.html      1080x1920 vertical (the main cut)
//   landscape.html  1920x1080 landscape
// Run: node build.mjs   (then check / snapshot / render with the HyperFrames CLI)
import { writeFileSync, mkdirSync, cpSync } from "node:fs";

const DURATION = 55;

// ---------- copy (short, one idea per scene) ----------
const SCENES = [
  { id: "hook", start: 0, end: 5, h: "Four roommates.<br><em>One bill.</em>", sub: ["Who owes what?"] },
  { id: "home", start: 5, end: 12.5, h: "Who owes what,<br><em>at a glance.</em>", sub: ["One shared view of your room’s money."] },
  { id: "expense", start: 12.5, end: 20, h: "Add any expense<br><em>in a tap.</em>", sub: ["Water, internet, groceries or rent."] },
  { id: "meralco", start: 20, end: 27.5, h: "Who loaded<br><em>Meralco</em> last?", sub: ["Every load and every turn, tracked."] },
  { id: "billing", start: 27.5, end: 35, h: "Prepaid <em>or</em><br>postpaid.", sub: ["Prepaid: log every load you top up.", "Postpaid: split the monthly bill."] },
  { id: "split", start: 35, end: 42.5, h: "Split the bill<br><em>in seconds.</em>", sub: ["Fair shares, worked out for you."] },
  { id: "settle", start: 42.5, end: 50, h: "Settle up,<br><em>stress-free.</em>", sub: ["Record payments. Send a friendly reminder."] },
];

// ---------- real app screens (390 x 844 points, captured at 3x) ----------
const SCREENS = ["home", "expense", "meralco", "meralco-prepaid", "meralco-postpaid", "split-postpaid", "balances-tab", "remind"];

// Close-ups: a real piece of a real screen, lifted out and enlarged. Box in screen points.
const PUNCHES = [
  { id: "p-home", src: "home", box: [20, 200, 350, 206], in: 7.6, out: 10.8 },
  { id: "p-expense", src: "expense", box: [20, 75, 350, 215], in: 14.6, out: 18.4 },
  { id: "p-meralco", src: "meralco", box: [20, 80, 350, 212], in: 22.0, out: 26.0 },
  { id: "p-billing", src: "meralco-prepaid", alt: "meralco-postpaid", swap: 31.2, box: [20, 106, 350, 132], in: 28.2, out: 34.0 },
  { id: "p-split", src: "split-postpaid", box: [20, 106, 350, 378], in: 37.0, out: 41.4 },
  { id: "p-remind", src: "remind", box: [20, 383, 350, 120], in: 45.6, out: 49.2 },
];

// Taps inside the phone (screen points) and what they lead to.
const TAPS = [
  { t: 11.9, x: 195, y: 520 }, // Home: Add expense
  { t: 19.5, x: 195, y: 458 }, // Home: Meralco
  { t: 26.7, x: 195, y: 802 }, // Meralco: Add Meralco
  { t: 31.0, x: 286, y: 172 }, // Add Meralco: Postpaid
  { t: 42.2, x: 248, y: 44 }, // Home: Balances tab
  { t: 44.8, x: 299, y: 467 }, // Balances: Remind
];

const ROOMIES = [
  { i: "AS", n: "Alex", c: "as" },
  { i: "BR", n: "Bea", c: "mint" },
  { i: "CM", n: "Carlo", c: "mint" },
  { i: "DC", n: "Dana", c: "mint" },
];

const FORMATS = {
  vertical: {
    file: "index.html", W: 1080, H: 1920,
    // Vertical keeps words inside the band TikTok, Reels and Shorts all leave clear (x 120..888),
    // so the whole layout is centred on x = 504 rather than the frame's middle.
    copy: { top: 300, left: 120, right: 192, align: "center", h: 92, sub: 36 },
    phone: { s: 1.08, cx: 504, top: 720 },
    punch: { cx: 504, cy: 1190, k: 2.05 },
    hook: { chipsTop: 670, chipsCx: 504, rumi: 340, rumiTop: 900, rumiCx: 504 },
    end: { rumi: 300, top: 520, cx: 504 },
  },
  landscape: {
    file: "landscape/index.html", W: 1920, H: 1080,
    copy: { top: 0, left: 1130, right: 70, align: "left", h: 84, sub: 32, vcenter: true },
    phone: { s: 0.96, cx: 560, top: 99 },
    punch: { cx: 820, cy: 600, k: 1.6 },
    hook: { chipsTop: 690, chipsCx: 560, rumi: 380, rumiTop: 250, rumiCx: 560 },
    end: { rumi: 260, top: 220, cx: 960 },
  },
};

// ---------- Rumi, ported from src/components/brand/rumi/Rumi.tsx ----------
const rumi = (id) => `
<svg id="${id}" class="rumi" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="50" cy="94" rx="24" ry="3.6" fill="rgba(35,45,70,0.12)"/>
  <g id="${id}-body">
    <ellipse cx="40" cy="88.5" rx="7.5" ry="4" fill="#86CBC0" stroke="#2F5B5E" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="60" cy="88.5" rx="7.5" ry="4" fill="#86CBC0" stroke="#2F5B5E" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M25 60 Q18 66 18.5 72" stroke="#2F5B5E" stroke-width="8.5" stroke-linecap="round" fill="none"/>
    <path d="M25 60 Q18 66 18.5 72" stroke="#9ED9CF" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M50 22 C68 22 80 36 80 56 C80 75 67 88 50 88 C33 88 20 75 20 56 C20 36 32 22 50 22 Z" fill="#9ED9CF" stroke="#2F5B5E" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="50" cy="58" rx="20" ry="16" fill="#FFF7EA"/>
    <ellipse cx="37.5" cy="63" rx="3.4" ry="2.1" fill="#F2B2AA" opacity="0.75"/>
    <ellipse cx="62.5" cy="63" rx="3.4" ry="2.1" fill="#F2B2AA" opacity="0.75"/>
    <path d="M39 27 L51 14.5 L63 27 Z" fill="#B9A8EA" stroke="#2F5B5E" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M44.5 26 L51 19.5 L57.5 26" stroke="#A08DDB" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M46.5 63 Q50 66 53.5 63" stroke="#26363A" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <g id="${id}-eyes">
      <ellipse cx="43" cy="55" rx="2.6" ry="3.1" fill="#26363A"/>
      <ellipse cx="57" cy="55" rx="2.6" ry="3.1" fill="#26363A"/>
      <ellipse cx="43.8" cy="54" rx="0.8" ry="0.8" fill="#FFFFFF"/>
      <ellipse cx="57.8" cy="54" rx="0.8" ry="0.8" fill="#FFFFFF"/>
    </g>
    <g id="${id}-arm">
      <path d="M75 60 Q82 66 81.5 72" stroke="#2F5B5E" stroke-width="8.5" stroke-linecap="round" fill="none"/>
      <path d="M75 60 Q82 66 81.5 72" stroke="#9ED9CF" stroke-width="4" stroke-linecap="round" fill="none"/>
    </g>
  </g>
</svg>`;

const STATUS = `<div class="status" data-layout-ignore><span>9:41</span><span class="icons">
<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#23272F"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#23272F"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#23272F"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#23272F"/></svg>
<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5l2.2-2.6a3.2 3.2 0 0 0-4.4 0L8 11.5zM3.6 6.6l1.4 1.6a4.6 4.6 0 0 1 6 0l1.4-1.6a6.8 6.8 0 0 0-8.8 0zM.8 3.4l1.4 1.6a8.8 8.8 0 0 1 11.6 0l1.4-1.6a11 11 0 0 0-14.4 0z" fill="#23272F"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="#23272F" opacity=".4"/><rect x="2.5" y="2.5" width="19" height="8" rx="2" fill="#23272F"/><rect x="25" y="4.5" width="1.6" height="4" rx=".8" fill="#23272F" opacity=".45"/></svg>
</span></div>`;

function build(name) {
  const F = FORMATS[name];
  const { W, H } = F;
  const s = F.phone.s;
  const PW = 418 * s, PH = 919 * s;
  const phoneLeft = F.phone.cx - PW / 2;
  const k = F.punch.k;
  const sceneLen = (sc) => +(sc.end - sc.start).toFixed(2);

  const copyHTML = SCENES.map((sc, i) => `
      <div id="copy-${sc.id}" class="copy clip" data-start="${sc.start}" data-duration="${sceneLen(sc)}" data-track-index="1">
        <div class="brand"><i></i>MyRoomie</div>
        <h1 id="h-${sc.id}">${sc.h}</h1>
        <div class="subs">${sc.sub.map((t, j) => `<p class="sub" id="sub-${sc.id}-${j}">${t}</p>`).join("")}</div>
      </div>`).join("");

  const chips = ROOMIES.map((r, i) => `<div class="chip" id="chip-${i}"><span class="av ${r.c}">${r.i}</span><span class="nm">${r.n}</span></div>`).join("");

  const screens = SCREENS.map((sn, i) => `<img class="scr" id="scr-${sn}" src="assets/screens/${sn}.png" style="z-index:${i + 1}" alt="">`).join("\n                ");

  const taps = TAPS.map((tp, i) => `<div class="tap" id="tap-${i}" style="left:${tp.x - 30}px;top:${tp.y - 30}px"></div>`).join("");

  const punchHTML = PUNCHES.map((p) => {
    const [bx, by, bw, bh] = p.box;
    const w = bw * k, h = bh * k;
    const layer = (src, extra = "") => `<div class="pimg"${extra} style="background-image:url(assets/screens/${src}.png);background-size:${390 * k}px ${844 * k}px;background-position:${-bx * k}px ${-by * k}px"></div>`;
    return `
      <div id="${p.id}" class="punch clip" data-start="${p.in}" data-duration="${+(p.out - p.in + 0.45).toFixed(2)}" data-track-index="3">
        <div class="pcard" id="${p.id}-card" style="left:${F.punch.cx - w / 2}px;top:${F.punch.cy - h / 2}px;width:${w}px;height:${h}px">
          ${layer(p.src)}${p.alt ? layer(p.alt, ` id="${p.id}-alt"`) : ""}
        </div>
      </div>`;
  }).join("");

  const copyCss = F.copy.vcenter
    ? `top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;`
    : `top:${F.copy.top}px;`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <!-- Generated by build.mjs: edit there and re-run, or edit here directly. -->
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: 'Nunito'; font-weight: 800; src: url('assets/fonts/Nunito_800ExtraBold.ttf'); }
      @font-face { font-family: 'Nunito'; font-weight: 700; src: url('assets/fonts/Nunito_700Bold.ttf'); }
      @font-face { font-family: 'Nunito Sans'; font-weight: 400; src: url('assets/fonts/NunitoSans_400Regular.ttf'); }
      @font-face { font-family: 'Nunito Sans'; font-weight: 600; src: url('assets/fonts/NunitoSans_600SemiBold.ttf'); }
      :root { --ink: #23272F; --ink-2: #545B67; --primary: #4C6EA8; --bg: #FFFFFF; --app-bg: #F6F7F9; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: var(--bg); }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--bg); font-family: 'Nunito Sans'; }
      #bg { position: absolute; inset: 0; background: var(--bg); }

      .copy { position: absolute; left: ${F.copy.left}px; right: ${F.copy.right}px; ${copyCss} text-align: ${F.copy.align}; z-index: 5; }
      .brand { font: 800 30px/1 'Nunito'; color: var(--primary); display: inline-flex; align-items: center; gap: 12px; }
      .brand i { width: 12px; height: 12px; border-radius: 4px; background: var(--primary); display: inline-block; }
      .copy h1 { margin-top: 40px; font: 800 ${F.copy.h}px/0.98 'Nunito'; color: var(--ink); letter-spacing: -0.028em; }
      .copy h1 em { font-style: normal; color: var(--primary); }
      .subs { position: relative; margin-top: 30px; height: ${Math.round(F.copy.sub * 1.35 * (name === "vertical" ? 1 : 2))}px; }
      .sub { position: absolute; left: 0; right: 0; font: 400 ${F.copy.sub}px/1.35 'Nunito Sans'; color: var(--ink-2); }

      #hook-art { position: absolute; inset: 0; z-index: 4; }
      .chips { position: absolute; top: ${F.hook.chipsTop}px; left: ${F.hook.chipsCx - 330}px; width: 660px; display: flex; justify-content: space-between; }
      .chip { width: 150px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
      .av { width: 112px; height: 112px; border-radius: 56px; display: flex; align-items: center; justify-content: center; font: 700 40px/1 'Nunito'; }
      .av.as { background: #E3E8FB; color: #2D3F8E; }
      .av.mint { background: #DDF1E6; color: #1F6A46; }
      .nm { font: 600 30px/1 'Nunito Sans'; color: var(--ink-2); }
      #rumi-hook { position: absolute; width: ${F.hook.rumi}px; height: ${F.hook.rumi}px; left: ${F.hook.rumiCx - F.hook.rumi / 2}px; top: ${F.hook.rumiTop}px; }

      #phone-stage { position: absolute; inset: 0; perspective: ${Math.round(3400 * s)}px; z-index: 2; }
      .floor { position: absolute; left: ${F.phone.cx - PW * 0.475}px; top: ${F.phone.top + PH - 40}px; width: ${PW * 0.95}px; height: 90px;
               border-radius: 50%; background: rgba(35,39,47,0.16); filter: blur(42px); }
      #phone { position: absolute; left: ${phoneLeft}px; top: ${F.phone.top}px; width: ${PW}px; height: ${PH}px; transform-style: preserve-3d; }
      .layer { position: absolute; inset: 0; border-radius: ${64 * s}px; }
      .edge { background: #C9CED6; } .edge.dark { background: #B9BFC9; }
      .body { background: #E9ECF1; box-shadow: inset 0 0 0 ${1.5 * s}px #F7F8FA, inset 0 0 0 ${3 * s}px #CDD2DA; padding: ${5 * s}px; }
      .bezel { width: 100%; height: 100%; border-radius: ${59 * s}px; background: #15171B; padding: ${9 * s}px; }
      .screen { position: relative; width: 100%; height: 100%; overflow: hidden; border-radius: ${50 * s}px; background: var(--app-bg); }
      .inner { position: absolute; left: 0; top: 0; width: 390px; height: 891px; transform: scale(${s}); transform-origin: 0 0; }
      .status { position: absolute; top: 0; left: 0; right: 0; height: 47px; background: var(--app-bg); display: flex; align-items: center;
                justify-content: space-between; padding: 6px 30px 0 40px; font: 600 16px/1 'Nunito Sans'; color: var(--ink); z-index: 20; }
      .status .icons { display: flex; gap: 6px; align-items: center; }
      .island { position: absolute; top: 11px; left: 50%; width: 122px; height: 35px; margin-left: -61px; border-radius: 20px; background: #0B0C0E; z-index: 21; }
      .shotbox { position: absolute; top: 47px; left: 0; width: 390px; height: 844px; overflow: hidden; background: var(--app-bg); }
      .scr { position: absolute; left: 0; top: 0; width: 390px; height: 844px; opacity: 0; }
      .tap { position: absolute; width: 60px; height: 60px; border-radius: 30px; background: rgba(76,110,168,0.28); border: 3px solid rgba(76,110,168,0.55); opacity: 0; z-index: 30; }
      .glare { position: absolute; inset: 0; border-radius: ${50 * s}px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.04); }

      .punch { position: absolute; inset: 0; z-index: 6; }
      .pcard { position: absolute; border-radius: ${18 * k}px; overflow: hidden; background: var(--app-bg); opacity: 0;
               box-shadow: 0 30px 80px rgba(35,39,47,0.18), 0 6px 18px rgba(35,39,47,0.10), 0 0 0 1px rgba(35,39,47,0.05); }
      .pimg { position: absolute; inset: 0; background-repeat: no-repeat; }

      #endcard { position: absolute; top: 0; bottom: 0; left: ${F.end.cx - 450}px; width: 900px; z-index: 7; display: flex; flex-direction: column; align-items: center; padding-top: ${F.end.top}px; }
      #rumi-end { width: ${F.end.rumi}px; height: ${F.end.rumi}px; }
      .word { margin-top: 26px; font: 800 ${name === "vertical" ? 104 : 112}px/1 'Nunito'; color: var(--ink); letter-spacing: -0.03em; display: flex; align-items: center; gap: 26px; }
      .word i { width: 34px; height: 34px; border-radius: 11px; background: var(--primary); display: inline-block; }
      .tag { margin-top: 26px; font: 400 ${name === "vertical" ? 44 : 40}px/1.3 'Nunito Sans'; color: var(--ink-2); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DURATION}" data-width="${W}" data-height="${H}">
      <div id="bg"></div>
${copyHTML}

      <div id="hook-art" class="clip" data-start="0" data-duration="5" data-track-index="2">
        <div class="chips">${chips}</div>
        ${rumi("rumi-hook")}
      </div>

      <div id="phone-stage" class="clip" data-start="4.8" data-duration="45.4" data-track-index="2">
        <div class="floor" id="floor"></div>
        <div id="phone">
          <div class="layer edge dark" style="transform: translateZ(-22px)"></div>
          <div class="layer edge" style="transform: translateZ(-18px)"></div>
          <div class="layer edge" style="transform: translateZ(-14px)"></div>
          <div class="layer edge" style="transform: translateZ(-10px)"></div>
          <div class="layer edge" style="transform: translateZ(-6px)"></div>
          <div class="layer edge" style="transform: translateZ(-3px)"></div>
          <div class="layer body">
            <div class="bezel">
              <div class="screen">
                <div class="inner">
                  ${STATUS}
                  <div class="island"></div>
                  <div class="shotbox" data-layout-allow-overflow>
                ${screens}
                ${taps}
                  </div>
                </div>
                <div class="glare"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
${punchHTML}

      <div id="endcard" class="clip" data-start="50" data-duration="5" data-track-index="2">
        ${rumi("rumi-end")}
        <div class="word" id="end-word"><i></i>MyRoomie</div>
        <div class="tag" id="end-tag">Dorm expenses, together.</div>
      </div>

      <audio id="music" class="clip" src="assets/audio/sunny-acoustic-pop.mp3" data-start="0" data-duration="${DURATION}" data-track-index="8" data-volume="1" data-fade-out="2.5"></audio>
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      const SCENES = ${JSON.stringify(SCENES.map(({ id, start, end }) => ({ id, start, end })))};
      const TAPS = ${JSON.stringify(TAPS)};
      const PUNCHES = ${JSON.stringify(PUNCHES.map(({ id, in: a, out, swap, alt }) => ({ id, a, out, swap: alt ? swap : null })))};

      // ----- copy: rise in, lift out -----
      SCENES.forEach((sc, i) => {
        const parts = ["#copy-" + sc.id + " .brand", "#h-" + sc.id, "#sub-" + sc.id + "-0"];
        if (i === 0) {
          tl.set(parts.slice(0, 1), { opacity: 1, y: 0 }, 0);
          tl.fromTo("#h-hook", { opacity: 1, y: 0 }, { opacity: 1, y: 0, duration: 0.01 }, 0);
          tl.fromTo("#sub-hook-0", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, 2.2);
        } else {
          tl.fromTo(parts, { opacity: 0, y: 44 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.08 }, sc.start + 0.12);
        }
        tl.to(parts.concat(["#sub-" + sc.id + "-1"]).filter((p) => document.querySelector(p)),
          { opacity: 0, y: -34, duration: 0.32, ease: "power2.in" }, sc.end - 0.42);
      });
      // "One bill." lands on the beat
      tl.fromTo("#h-hook em", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, 1.1);
      // Billing: the sub-line follows the tap on Postpaid
      tl.set("#sub-billing-1", { opacity: 0 }, 0);
      tl.to("#sub-billing-0", { opacity: 0, y: -20, duration: 0.25, ease: "power2.in" }, 31.05);
      tl.fromTo("#sub-billing-1", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }, 31.3);

      // ----- hook: roommates and Rumi -----
      [0, 1, 2, 3].forEach((i) => {
        tl.fromTo("#chip-" + i, { opacity: 0, y: 30, scale: 0.7 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.8)" }, 0.3 + i * 0.31);
      });
      tl.fromTo("#rumi-hook", { y: 0, scale: 1, transformOrigin: "50% 90%" }, { y: 0, scale: 1, duration: 0.01 }, 0);
      tl.fromTo("#rumi-hook-arm", { rotation: 0, svgOrigin: "76 60" }, { rotation: -38, svgOrigin: "76 60", duration: 0.32, ease: "sine.inOut", yoyo: true, repeat: 5 }, 0.5);
      tl.fromTo("#rumi-hook-eyes", { scaleY: 1, svgOrigin: "50 55" }, { scaleY: 0.1, svgOrigin: "50 55", duration: 0.08, yoyo: true, repeat: 1 }, 2.9);
      tl.fromTo("#rumi-hook-body", { y: 0 }, { y: -6, duration: 0.31, ease: "sine.inOut", yoyo: true, repeat: 7 }, 0.0);
      tl.to(".chips, #rumi-hook", { opacity: 0, y: -40, scale: 0.94, duration: 0.4, ease: "power2.in", stagger: 0.06 }, 4.45);

      // ----- phone: enter, tilt per scene, exit -----
      const TILT = 12;
      tl.fromTo("#phone", { y: ${Math.round(H * 0.55)}, rotationY: -TILT, rotationX: 4, opacity: 1 },
        { y: 0, rotationY: -TILT, rotationX: 4, duration: 0.85, ease: "power3.out" }, 4.85);
      tl.fromTo("#floor", { opacity: 0 }, { opacity: 1, duration: 0.6 }, 5.1);
      SCENES.slice(2).forEach((sc, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        tl.to("#phone", { rotationY: TILT * dir, duration: 0.7, ease: "power2.inOut" }, sc.start - 0.1);
        tl.to("#phone", { rotationY: (TILT - 4) * dir, duration: sc.end - sc.start - 0.8, ease: "sine.inOut" }, sc.start + 0.6);
      });
      tl.to("#phone", { y: ${Math.round(H * 0.18)}, opacity: 0, duration: 0.55, ease: "power2.in" }, 49.5);
      tl.to("#floor", { opacity: 0, duration: 0.4 }, 49.5);

      // ----- screens inside the phone -----
      const S = (n) => "#scr-" + n;
      const push = (a, b, t) => {
        tl.fromTo(S(b), { opacity: 1, x: 390, y: 0 }, { x: 0, duration: 0.45, ease: "power2.inOut", immediateRender: false }, t);
        tl.to(S(a), { x: -110, duration: 0.45, ease: "power2.inOut" }, t);
        tl.set(S(a), { opacity: 0 }, t + 0.46);
      };
      const pop = (a, b, t) => {
        tl.fromTo(S(b), { opacity: 1, x: -110, y: 0 }, { x: 0, duration: 0.4, ease: "power2.inOut", immediateRender: false }, t);
        tl.to(S(a), { x: 390, duration: 0.4, ease: "power2.inOut" }, t);
        tl.set(S(a), { opacity: 0 }, t + 0.41);
      };
      const swap = (a, b, t) => {
        tl.fromTo(S(b), { opacity: 0, x: 0, y: 0 }, { opacity: 1, duration: 0.16, ease: "none", immediateRender: false }, t);
        tl.set(S(a), { opacity: 0 }, t + 0.17);
      };
      const scroll = (a, b, t) => {
        tl.fromTo(S(b), { opacity: 1, x: 0, y: 844 }, { y: 0, duration: 0.6, ease: "power2.inOut", immediateRender: false }, t);
        tl.to(S(a), { y: -844, duration: 0.6, ease: "power2.inOut" }, t);
        tl.set(S(a), { opacity: 0 }, t + 0.61);
      };
      tl.set(S("home"), { opacity: 1 }, 0);
      push("home", "expense", 12.2);
      pop("expense", "home", 19.0);
      push("home", "meralco", 19.8);
      push("meralco", "meralco-prepaid", 27.0);
      swap("meralco-prepaid", "meralco-postpaid", 31.2);
      scroll("meralco-postpaid", "split-postpaid", 34.6);
      pop("split-postpaid", "home", 41.8);
      swap("home", "balances-tab", 42.4);
      swap("balances-tab", "remind", 45.0);

      TAPS.forEach((tp, i) => {
        tl.fromTo("#tap-" + i, { opacity: 0.95, scale: 0.35 }, { opacity: 0, scale: 1.25, duration: 0.5, ease: "power2.out", immediateRender: false }, tp.t);
      });

      // ----- close-ups lifted out of the phone -----
      PUNCHES.forEach((p) => {
        const card = "#" + p.id + "-card";
        tl.fromTo(card, { opacity: 0, scale: 0.55, y: 90 }, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "power3.out" }, p.a);
        tl.to(card, { scale: 1.045, duration: p.out - p.a - 0.55, ease: "none" }, p.a + 0.55);
        tl.to(card, { opacity: 0, scale: 0.6, y: 90, duration: 0.4, ease: "power2.in" }, p.out);
        if (p.swap) {
          tl.fromTo("#" + p.id + "-alt", { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "none" }, p.swap);
        }
      });

      // ----- end card -----
      tl.fromTo("#rumi-end", { opacity: 0, scale: 0.5, y: 40, transformOrigin: "50% 90%" }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: "back.out(1.7)" }, 50.15);
      tl.fromTo("#rumi-end-arm", { rotation: 0, svgOrigin: "76 60" }, { rotation: -38, svgOrigin: "76 60", duration: 0.32, ease: "sine.inOut", yoyo: true, repeat: 5 }, 50.8);
      tl.fromTo("#rumi-end-eyes", { scaleY: 1, svgOrigin: "50 55" }, { scaleY: 0.1, svgOrigin: "50 55", duration: 0.08, yoyo: true, repeat: 1 }, 53.2);
      tl.fromTo("#end-word", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 50.6);
      tl.fromTo("#end-tag", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }, 50.9);

      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
  if (F.file.includes("/")) {
    // The landscape cut is its own small project: one root composition per project.
    const dir = new URL(F.file.split("/")[0] + "/", import.meta.url);
    mkdirSync(dir, { recursive: true });
    cpSync(new URL("assets/", import.meta.url), new URL("assets/", dir), { recursive: true });
    for (const f of ["hyperframes.json", "package.json"]) cpSync(new URL(f, import.meta.url), new URL(f, dir));
    writeFileSync(new URL("meta.json", dir), JSON.stringify({ id: "myroomie-teaser-landscape", name: "MyRoomie teaser (landscape)" }, null, 2));
  }
  writeFileSync(new URL(F.file, import.meta.url), html);
  console.log("wrote", F.file);
}

build("vertical");
build("landscape");
