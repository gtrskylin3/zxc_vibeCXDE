const medals = import.meta.glob("./medals/*", {
  eager: true,
  query: "?inline",
  import: "default",
});
const icons = Object.keys(medals)
  .sort()
  .map((path) => medals[path]);
const ranks = [
  ["Рекрут", [0, 150, 300, 460, 610]],
  ["Страж", [770, 920, 1080, 1230, 1400]],
  ["Рыцарь", [1540, 1700, 1850, 2000, 2150]],
  ["Герой", [2310, 2450, 2610, 2770, 2930]],
  ["Легенда", [3080, 3230, 3390, 3540, 3700]],
  ["Властелин", [3850, 4000, 4150, 4300, 4460]],
  ["Божество", [4620, 4820, 5020, 5220, 5420]],
  ["Титан", [5620]],
];
const levels = ranks.flatMap(([name, points], rank) =>
  points.map((min, step) => ({
    rank,
    step,
    min,
    label: points.length === 1 ? name : name + " " + (step + 1) + "★",
  })),
);
const $ = (id) => document.getElementById(id);
const nickname = $("nickname");
const scores = new Map();
let onlineScore = null;
export function showOnlineScore(value) {
  onlineScore = value;
  profile = null;
  select();
}
let profile,
  score = 0,
  earned = 0,
  current;
function medal(img, index) {
  img.src = icons[index];
  img.className = "medal tier" + index;
  img.alt = "";
}
const rows = ranks.map(([name, points], i) => {
  const row = $("rankRows").insertRow();
  const label = document.createElement("th");
  label.scope = "row";
  const img = new Image();
  medal(img, i);
  label.append(img, name);
  row.append(label);
  for (const min of points) {
    const cell = row.insertCell();
    if (points.length === 1) cell.colSpan = 5;
    cell.textContent = points.length === 1 ? min + "+ MMR" : min;
  }
  return row;
});
function render() {
  const index = levels.findLastIndex((level) => score >= level.min);
  const level = levels[index],
    next = levels[index + 1];
  if (current !== level) {
    current = level;
    medal($("rankIcon"), level.rank);
    $("rankName").textContent = level.label;
    rows.forEach((row, i) => {
      row.classList.toggle("current", i === level.rank);
      row.classList.toggle("locked", i > level.rank);
    });
    $("rankRows")
      .querySelector("[aria-current]")
      ?.removeAttribute("aria-current");
    rows[level.rank].cells[level.step + 1].setAttribute("aria-current", "true");
  }
  $("rankScore").textContent = score + " MMR";
  const amount = next ? (score - level.min) / (next.min - level.min) : 1;
  $("rankFill").style.width = amount * 100 + "%";
  $("rankNext").textContent = next
    ? "До «" + next.label + "» осталось " + (next.min - score) + " MMR"
    : "Высшее звание достигнуто";
  $("rankTotal").textContent = level.label + "  ·  " + score + " MMR";
}
function select() {
  const name = nickname.value.trim();
  $("profileName").textContent = name || "Игрок";
  const key = "raid.rating." + name.normalize("NFC").toLowerCase();
  if (key === profile) return;
  profile = key;
  if (onlineScore !== null) {
    score = onlineScore;
    render();
    return;
  }
  score = scores.get(key) ?? 0;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(saved) && saved > score) score = saved;
  } catch {}
  render();
}
nickname.addEventListener("input", select);
$("profile").onclick = () => $("ranks").showModal();
$("closeRanks").onclick = () => $("ranks").close();
export function beginRating() {
  if (onlineScore !== null) profile = null;
  select();
  earned = 0;
  $("promotion").hidden = true;
}
export function creditPudge(elite) {
  const gain = elite ? 50 : 10;
  score += gain;
  earned += gain;
  if (onlineScore === null) {
    scores.set(profile, score);
    try {
      localStorage.setItem(profile, String(score));
    } catch {}
  }
  const previous = current;
  render();
  if (previous === current) return;
  const banner = $("promotion");
  medal($("promotionIcon"), current.rank);
  $("promotionTitle").textContent =
    previous.rank === current.rank ? "НОВАЯ ЗВЕЗДА" : "НОВОЕ ЗВАНИЕ";
  $("promotionName").textContent = current.label;
  banner.hidden = false;
  banner.getAnimations().forEach((a) => a.cancel());
  banner.animate(
    [
      { opacity: 0, translate: "0 12px" },
      { opacity: 1, translate: "0 0", offset: 0.12 },
      { opacity: 1, offset: 0.84 },
      { opacity: 0 },
    ],
    { duration: 2800, fill: "forwards" },
  );
}
export function ratingResult(practice) {
  return practice
    ? "Тренировка · без рейтинга"
    : "+" +
        earned +
        " MMR за рейд  ·  " +
        current.label +
        "  ·  " +
        score +
        " MMR";
}
