const medals = import.meta.glob("./medals/*", {
  eager: true,
  query: "?inline",
  import: "default",
});
const icons = Object.keys(medals)
  .sort()
  .map((path) => medals[path]);
const ranks = [
  "Рекрут",
  "Страж",
  "Рыцарь",
  "Герой",
  "Легенда",
  "Властелин",
  "Божество",
  "Титан",
  "Титан крови",
];
const thresholds = ranks.map((_, i) => 50 * i * (i + 1));
const $ = (id) => document.getElementById(id);
const nickname = $("nickname");
const scores = new Map();
let profile,
  score = 0,
  earned = 0,
  current = 0;
function medal(img, index) {
  img.src = icons[index];
  img.className = "medal tier" + index;
  img.alt = "";
}
const rows = ranks.map((name, i) => {
  const row = document.createElement("li");
  const img = new Image();
  medal(img, i);
  const label = document.createElement("span");
  label.textContent = name;
  const points = document.createElement("span");
  points.textContent = thresholds[i] + " MMR";
  row.append(img, label, points);
  $("rankList").append(row);
  return row;
});
function render() {
  const index = thresholds.findLastIndex((min) => score >= min);
  if (current !== index || !$("rankIcon").hasAttribute("src")) {
    current = index;
    medal($("rankIcon"), current);
    $("rankName").textContent = ranks[current];
    rows.forEach((row, i) => {
      row.classList.toggle("current", i === current);
      row.classList.toggle("locked", i > current);
    });
  }
  const next = thresholds[current + 1];
  $("rankScore").textContent = score + " MMR";
  const amount = next
    ? (score - thresholds[current]) / (next - thresholds[current])
    : 1;
  $("rankFill").style.width = amount * 100 + "%";
  $("rankNext").textContent = next
    ? "До звания «" +
      ranks[current + 1] +
      "» осталось " +
      (next - score) +
      " MMR"
    : "Высшее звание достигнуто";
  $("rankTotal").textContent = ranks[current] + "  ·  " + score + " MMR";
}
function select() {
  const name = nickname.value.trim();
  $("profileName").textContent = name || "Игрок";
  const key = "raid.rating." + name.normalize("NFC").toLowerCase();
  if (key === profile) return;
  profile = key;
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
  select();
  earned = 0;
  $("promotion").hidden = true;
}
export function creditPudge(elite) {
  const gain = elite ? 50 : 10;
  score += gain;
  earned += gain;
  scores.set(profile, score);
  try {
    localStorage.setItem(profile, String(score));
  } catch {}
  const previous = current;
  render();
  if (previous === current) return;
  const banner = $("promotion");
  medal($("promotionIcon"), current);
  $("promotionName").textContent = ranks[current];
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
        ranks[current] +
        "  ·  " +
        score +
        " MMR";
}
