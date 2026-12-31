const $ = s => document.querySelector(s);
const pages = [...document.querySelectorAll(".page")];
const music = $("#music"), mute = $("#mute"), canvas = $("#sky"), ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const colors = ["#ffa6bd", "#ffd87a", "#a8dd9b", "#9fd8ff", "#fffdf4", "#d3a8ff"];
const rand = (a, b) => a + Math.random() * (b - a);
let current = 0, busy = false, audio, sparks = [], W, H, show;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * d;
  canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

function tone(freq, length, volume, type = "sine") {
  if (!audio || music.muted) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq / 2, t + length);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(.001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + length);
}

const shapes = {
  round: a => { const r = rand(.3, 1); return [Math.cos(a) * r, Math.sin(a) * r]; },
  heart: a => [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16],
  clover: a => { const r = Math.sqrt(Math.abs(Math.sin(2 * a))); return [Math.cos(a) * r, Math.sin(a) * r]; }
};

function burst(x, y, kind = ["round", "round", "heart", "clover"][rand(0, 4) | 0], power = 5) {
  const color = kind === "clover" ? "#a8dd9b" : colors[rand(0, colors.length) | 0];
  const n = still ? 24 : 70;
  for (let i = 0; i < n; i++) {
    const [dx, dy] = shapes[kind](i / n * Math.PI * 2);
    sparks.push({ x, y, vx: dx * power, vy: dy * power, life: 1, color });
  }
  tone(rand(160, 260), .35, .12, "triangle");
}

function hearts(x, y) {
  for (let i = 0; i < 10; i++) sparks.push({ x, y, vx: rand(-3, 3), vy: rand(-6, -2), life: 1, color: i % 2 ? "#d3a8ff" : "#ffa6bd", text: "♥", size: rand(18, 34) });
  tone(rand(600, 900), .2, .08);
}

const holdButton = $("#hold");
let holding = false, progress = 0, dots = [], morph = 0, loved = false;

function sample(draw) {
  const c = document.createElement("canvas");
  c.width = c.height = 300;
  const g = c.getContext("2d");
  draw(g);
  const data = g.getImageData(0, 0, 300, 300).data, points = [];
  for (let y = 0; y < 300; y += 7)
    for (let x = 0; x < 300; x += 7)
      if (data[(y * 300 + x) * 4 + 3] > 128) points.push([x - 150, y - 150]);
  return points;
}

function prepareDots() {
  const heart = sample(g => {
    g.beginPath();
    for (let a = 0; a < 6.3; a += .05) {
      const [x, y] = shapes.heart(a);
      g.lineTo(150 + x * 125, 150 + y * 125);
    }
    g.fill();
  });
  const name = sample(g => {
    g.font = "700 120px 'Shantell Sans', cursive";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("Tilly", 150, 150, 290);
  });
  dots = heart.map((p, i) => ({ heart: p, name: name[i % name.length], sx: rand(0, W), sy: rand(0, H) }));
}

function drawDots() {
  if (!dots.length || current !== 2) return;
  if (!loved) {
    progress = Math.max(0, Math.min(1, progress + (holding ? .007 : -.02)));
    holdButton.style.setProperty("--p", progress);
    if (progress === 1) {
      loved = true;
      morph = performance.now();
      $("#after").hidden = false;
      holdButton.hidden = true;
      $("#after").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (!progress) return;
  }
  const t = loved ? (performance.now() - morph) / 1000 : 0;
  holdButton.closest(".sheet").classList.toggle("dim", t < 5);
  if (t > 5) {
    dots.forEach((d, i) => i % 9 || burst(W / 2 + d.name[0], H * .4 + d.name[1], "heart", 3));
    dots = [];
    return;
  }
  const scale = Math.min(1.25, W / 330);
  const m = Math.max(0, Math.min(1, t - 1.6));
  const e = 1 - (1 - progress) ** 3;
  dots.forEach(d => {
    const tx = W / 2 + (d.heart[0] + (d.name[0] - d.heart[0]) * m) * scale;
    const ty = H * .4 + (d.heart[1] + (d.name[1] - d.heart[1]) * m) * scale;
    ctx.fillStyle = m > .5 ? "#fffdf4" : "#ff86a6";
    ctx.beginPath();
    ctx.arc(d.sx + (tx - d.sx) * e, d.sy + (ty - d.sy) * e, 3, 0, 7);
    ctx.fill();
  });
}

function frame() {
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  sparks = sparks.filter(p => p.life > 0);
  sparks.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= .965;
    p.vy = p.vy * .965 + .05;
    p.life -= .013;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    if (p.text) {
      ctx.font = p.size + "px serif";
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, 7);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
  drawDots();
  requestAnimationFrame(frame);
}

function reveal(page) {
  page.querySelectorAll(".line").forEach((el, i) => setTimeout(() => el.classList.add("show"), 350 + i * (page === pages[0] ? 800 : 450)));
}

function decorate(page) {
  const sheet = page.querySelector(".sheet");
  page.dataset.stickers.split(",").forEach((n, i) => {
    const img = new Image();
    img.src = `stiker${n}.png`;
    img.alt = "";
    img.className = "sticker";
    img.style[i % 2 ? "bottom" : "top"] = rand(14, 30) + "px";
    img.style[Math.random() > .5 ? "left" : "right"] = i ? rand(8, 16) + "px" : rand(56, 76) + "px";
    img.style.rotate = rand(-14, 14) + "deg";
    img.onclick = () => {
      img.animate({ transform: ["rotate(0)", "rotate(18deg) scale(1.2)", "rotate(-14deg)", "rotate(0)"] }, 600);
      tone(rand(500, 800), .15, .08);
    };
    sheet.append(img);
  });
}

function reset() {
  progress = 0;
  loved = false;
  dots = [];
  holdButton.hidden = false;
  holdButton.closest(".sheet").classList.remove("dim");
  holdButton.style.setProperty("--p", 0);
  $("#after").hidden = true;
  $(".done").hidden = true;
  document.querySelectorAll("input").forEach(i => i.checked = false);
  document.querySelectorAll(".line").forEach(l => l.classList.remove("show"));
}

function go(event) {
  if (busy) return;
  busy = true;
  if (current === 0) {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    if (music.paused) music.play().catch(() => mute.classList.add("off"));
    mute.hidden = false;
  }
  clearInterval(show);
  const old = pages[current];
  current = (current + 1) % pages.length;
  const page = pages[current];
  if (!current) reset();
  page.scrollTop = 0;
  old.classList.replace("on", "leaving");
  page.classList.add("on");
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const done = () => {
    old.classList.remove("leaving");
    busy = false;
    if (current === 2) prepareDots();
  };
  if (still) done();
  else page.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(W, H)}px at ${x}px ${y}px)`] }, { duration: 1100, easing: "cubic-bezier(.7,0,.2,1)" }).onfinish = done;
  burst(x, y, "clover");
  reveal(page);
}

document.querySelectorAll(".next").forEach(b => b.addEventListener("click", go));

const press = on => holding = on;
holdButton.addEventListener("pointerdown", e => { holdButton.setPointerCapture(e.pointerId); press(true); });
["pointerup", "pointercancel", "lostpointercapture", "blur", "keyup"].forEach(n => holdButton.addEventListener(n, () => press(false)));
holdButton.addEventListener("keydown", e => (e.key === " " || e.key === "Enter") && (e.preventDefault(), press(true)));
holdButton.addEventListener("contextmenu", e => e.preventDefault());

$("#lovePhoto").addEventListener("click", e => hearts(e.clientX, e.clientY));

$(".calendar").addEventListener("change", () => {
  const all = [...document.querySelectorAll("input")];
  tone(700, .18, .08);
  const complete = all.every(i => i.checked);
  $(".done").hidden = !complete;
  if (complete) [.2, .5, .8].forEach(x => burst(W * x, H * .3, "clover"));
});

$("#finale").addEventListener("click", () => {
  clearInterval(show);
  let n = 0;
  show = setInterval(() => {
    burst(rand(W * .15, W * .85), rand(H * .1, H * .55), ["round", "heart", "clover"][n % 3], rand(4, 7));
    if (++n > 24) clearInterval(show);
  }, 420);
});

document.addEventListener("pointerdown", e => {
  if (current && !e.target.closest("button,label,figure,.sticker")) burst(e.clientX, e.clientY);
});

mute.addEventListener("click", () => {
  if (music.paused) music.play();
  else music.muted = !music.muted;
  mute.classList.toggle("off", music.muted);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) music.pause();
  else if (!mute.hidden) music.play().catch(() => {});
});

addEventListener("resize", resize);
resize();
pages.forEach(decorate);
reveal(pages[0]);
frame();
