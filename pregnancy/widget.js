// Pregnancy Tracker widget for Scriptable (free on the App Store).
// Shows weeks + days, days to go, a 40-week ring and baby's size.
// Your due date: run this script once in Scriptable to enter it,
// or put it in the widget's Parameter field as YYYY-MM-DD.
// Tapping the widget opens the tracker.

const APP_URL = "https://rythmfade-coder.github.io/pregnancy/";
const KEY = "pregnancyTrackerDueDate";
const DAY = 86400000;

const SIZES = {4:["poppy seed",0.1,0],5:["sesame seed",0.2,0],6:["lentil",0.6,0],7:["blueberry",1.3,0],8:["raspberry",1.6,1],9:["cherry",2.3,2],10:["strawberry",3.1,4],11:["fig",4.1,7],12:["lime",5.4,14],13:["lemon",7.4,23],14:["nectarine",8.7,43],15:["apple",10.1,70],16:["avocado",11.6,100],17:["pear",13,140],18:["bell pepper",14.2,190],19:["mango",15.3,240],20:["banana",25.6,300],21:["carrot",26.7,360],22:["papaya",27.8,430],23:["grapefruit",28.9,500],24:["cantaloupe",30,600],25:["cauliflower",34.6,660],26:["head of lettuce",35.6,760],27:["cabbage",36.6,875],28:["eggplant",37.6,1000],29:["butternut squash",38.6,1150],30:["coconut",39.9,1300],31:["pineapple",41.1,1500],32:["spaghetti squash",42.4,1700],33:["celery bunch",43.7,1900],34:["honeydew melon",45,2100],35:["head of romaine",46.2,2400],36:["crenshaw melon",47.4,2600],37:["bunch of chard",48.6,2900],38:["leek",49.8,3100],39:["small watermelon",50.7,3300],40:["pumpkin",51.2,3500]};

const BERRY = new Color("#7a1f47");
const BERRY_DARK = new Color("#5c1736");
const INK = new Color("#fff4f7");
const SOFT = new Color("#fff4f7", 0.75);
const DONE = [new Color("#ffd9c7"), new Color("#ffb394"), new Color("#ff8d7a")];

function parseDate(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((s || "").trim());
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(d) ? null : d;
}
function todayMidnight() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
function fmtDate(d) {
  const df = new DateFormatter();
  df.dateFormat = "MMM d, yyyy";
  return df.string(d);
}

async function askDueDate(current) {
  const a = new Alert();
  a.title = "Your due date";
  a.message = "Enter it as year-month-day, for example 2027-03-22.";
  a.addTextField("YYYY-MM-DD", current || "");
  a.addAction("Save");
  a.addCancelAction("Cancel");
  const i = await a.presentAlert();
  if (i === -1) return null;
  const v = a.textFieldValue(0).trim();
  if (!parseDate(v)) {
    const e = new Alert();
    e.title = "That date didn't work";
    e.message = "Use the format 2027-03-22.";
    e.addAction("OK");
    await e.presentAlert();
    return null;
  }
  Keychain.set(KEY, v);
  return v;
}

// 40-segment ring drawn as an image
function ringImage(size, ga, opts) {
  const o = opts || {};
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const c = size / 2, rOut = size / 2 - 1, rIn = rOut * (o.thick ? 0.7 : 0.78);
  const week = Math.floor(ga / 7), step = (2 * Math.PI) / 40, gap = 0.025;
  for (let i = 0; i < 40; i++) {
    const a0 = i * step + gap, a1 = (i + 1) * step - gap;
    const pts = [];
    for (let k = 0; k <= 4; k++) { const a = a0 + (a1 - a0) * k / 4; pts.push(new Point(c + rOut * Math.sin(a), c - rOut * Math.cos(a))); }
    for (let k = 4; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 4; pts.push(new Point(c + rIn * Math.sin(a), c - rIn * Math.cos(a))); }
    const p = new Path();
    p.addLines(pts);
    p.closeSubpath();
    let col;
    if (o.mono) col = i < week ? new Color("#ffffff", 1) : i === week ? new Color("#ffffff", 0.75) : new Color("#ffffff", 0.22);
    else col = i < week ? DONE[i < 13 ? 0 : i < 27 ? 1 : 2] : i === week ? new Color("#ffffff") : new Color("#ffffff", 0.16);
    ctx.addPath(p);
    ctx.setFillColor(col);
    ctx.fillPath();
  }
  if (o.center) {
    ctx.setTextAlignedCenter();
    ctx.setTextColor(new Color("#ffffff"));
    ctx.setFont(Font.boldRoundedSystemFont(o.centerSize || size * 0.22));
    const h = (o.centerSize || size * 0.22) * 1.25;
    ctx.drawTextInRect(o.center, new Rect(0, c - h / 2 - (o.sub ? h * 0.2 : 0), size, h));
    if (o.sub) {
      ctx.setFont(Font.mediumRoundedSystemFont(size * 0.09));
      ctx.setTextColor(new Color("#ffffff", 0.8));
      ctx.drawTextInRect(o.sub, new Rect(0, c + h * 0.35, size, size * 0.14));
    }
  }
  return ctx.getImage();
}

function addText(stack, text, font, color, lines) {
  const t = stack.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = lines || 1;
  t.minimumScaleFactor = 0.7;
  return t;
}

function berryBackground(w) {
  const g = new LinearGradient();
  g.colors = [BERRY, BERRY_DARK];
  g.locations = [0, 1];
  w.backgroundGradient = g;
}

function build(family, due) {
  const w = new ListWidget();
  w.url = APP_URL;
  const tomorrow = todayMidnight(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setMinutes(5);
  w.refreshAfterDate = tomorrow;
  const accessory = family.startsWith("accessory");
  if (!accessory) berryBackground(w);

  if (!due) {
    if (family === "accessoryInline") { addText(w, "Set your due date", Font.systemFont(12), INK); return w; }
    addText(w, "Pregnancy", Font.boldRoundedSystemFont(accessory ? 12 : 16), INK);
    w.addSpacer(4);
    addText(w, accessory ? "Run the script to set your due date" : "Open Scriptable and run this script once to enter your due date.", Font.systemFont(accessory ? 11 : 13), SOFT, 4);
    return w;
  }

  const days = Math.round((due - todayMidnight()) / DAY);
  const ga = 280 - days;
  const wk = Math.floor(ga / 7), dd = ((ga % 7) + 7) % 7;
  const wd = `${wk}w ${dd}d`;
  const togo = days > 1 ? `${days} days to go` : days === 1 ? "1 day to go" : days === 0 ? "Due today" : `${-days} day${days === -1 ? "" : "s"} past due`;
  const sz = SIZES[Math.min(40, wk)];
  const sizeLine = sz ? `Size of a ${sz[0]}` : "Too early to measure";

  if (ga < 0 || ga > 300) {
    addText(w, "Check your due date", Font.boldRoundedSystemFont(14), INK);
    addText(w, "It looks more than 40 weeks away or long past.", Font.systemFont(12), SOFT, 3);
    return w;
  }

  if (family === "accessoryInline") {
    addText(w, `${wd} · ${togo}`, Font.systemFont(12), INK);
    return w;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const img = w.addImage(ringImage(64, ga, { mono: true, thick: true, center: String(wk), centerSize: 22, sub: "weeks" }));
    img.imageSize = new Size(64, 64);
    img.centerAlignImage();
    return w;
  }
  if (family === "accessoryRectangular") {
    addText(w, `Week ${Math.min(wk + 1, 42)} · ${wd}`, Font.boldRoundedSystemFont(15), INK);
    addText(w, togo, Font.systemFont(13), INK);
    addText(w, sizeLine, Font.systemFont(12), SOFT);
    return w;
  }

  if (family === "small") {
    w.setPadding(12, 12, 12, 12);
    const top = w.addStack(); top.addSpacer();
    const img = top.addImage(ringImage(110, ga, { center: wd, centerSize: 20 }));
    img.imageSize = new Size(110, 110);
    top.addSpacer();
    w.addSpacer(8);
    const b = w.addStack(); b.addSpacer();
    addText(b, togo, Font.semiboldRoundedSystemFont(13), INK);
    b.addSpacer();
    return w;
  }

  // medium and large
  w.setPadding(14, 16, 14, 16);
  const row = w.addStack();
  row.centerAlignContent();
  const ringSize = family === "large" ? 140 : 124;
  const img = row.addImage(ringImage(ringSize, ga, { center: wd, centerSize: ringSize * 0.17 }));
  img.imageSize = new Size(ringSize, ringSize);
  row.addSpacer(16);
  const col = row.addStack();
  col.layoutVertically();
  addText(col, `Week ${Math.min(wk + 1, 42)}`, Font.boldRoundedSystemFont(26), INK);
  col.addSpacer(2);
  addText(col, togo, Font.semiboldRoundedSystemFont(15), INK);
  col.addSpacer(6);
  addText(col, `Due ${fmtDate(due)}`, Font.systemFont(13), SOFT);
  addText(col, sizeLine, Font.systemFont(13), SOFT, 2);
  row.addSpacer();

  if (family === "large") {
    w.addSpacer(16);
    const tri = ga < 98 ? 1 : ga < 196 ? 2 : 3;
    addText(w, `Trimester ${tri} · ${Math.max(0, Math.min(100, Math.round(ga / 2.8)))}% of the way`, Font.semiboldRoundedSystemFont(14), INK);
    w.addSpacer(8);
    const bar = w.addStack();
    bar.size = new Size(0, 10);
    const pct = Math.max(0, Math.min(1, ga / 280));
    const fill = bar.addStack();
    fill.size = new Size(Math.max(6, 290 * pct), 10);
    fill.backgroundColor = new Color("#ffb394");
    fill.cornerRadius = 5;
    const rest = bar.addStack();
    rest.size = new Size(Math.max(0, 290 * (1 - pct)), 10);
    rest.backgroundColor = new Color("#ffffff", 0.18);
    rest.cornerRadius = 5;
    w.addSpacer(14);
    if (sz) addText(w, `Around ${sz[1]} cm long${sz[2] ? `, ${sz[2] >= 1000 ? (sz[2] / 1000).toFixed(1) + " kg" : sz[2] + " g"}` : ""}`, Font.systemFont(13), SOFT);
    w.addSpacer();
  }
  return w;
}

// ---- run ----
let dueText = (args.widgetParameter || "").trim();
if (!parseDate(dueText) && Keychain.contains(KEY)) dueText = Keychain.get(KEY);
if (config.runsInApp) {
  const v = await askDueDate(parseDate(dueText) ? dueText : "");
  if (v) dueText = v;
}
const due = parseDate(dueText);
const family = config.widgetFamily || "medium";
const widget = build(family, due);

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
