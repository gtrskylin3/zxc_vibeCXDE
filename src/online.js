import { AuthClient } from "@supabase/auth-js";
import { showOnlineScore } from "./rating.js";

const url = "https://ckoeoeaxagstmdrwayrm.supabase.co";
const apikey = "sb_publishable_AaEk6khhLwxiR9oQdML06g_MDV-dwuV";
const $ = (id) => document.getElementById(id);
const nick = $("nickname");
const enabled = location.protocol !== "file:";
const auth = enabled
  ? new AuthClient({
      url: url + "/auth/v1",
      headers: { apikey },
      storageKey: "pudge.auth.v1",
      detectSessionInUrl: false,
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    })
  : null;
let online = false,
  profile,
  run,
  ready = false,
  busy = false,
  loading = false,
  pending,
  owner;
const pendingKey = (uid) => "pudge.pending." + uid;

async function rpc(method, params = {}, session) {
  const headers = { apikey, "Content-Type": "application/json" };
  if (session) headers.Authorization = "Bearer " + session.access_token;
  const res = await fetch(url + "/rest/v1/rpc/raid_" + method, {
    method: "POST",
    headers,
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.message);
  return data;
}
async function session(create = false) {
  const { data, error } = await auth.getSession();
  if (error) throw error;
  if (data.session || !create) return data.session;
  const login = await auth.signInAnonymously();
  if (login.error) throw login.error;
  return login.data.session;
}
function status(text) {
  $("netStatus").textContent = text;
}
nick.addEventListener("input", () => {
  if (online && !profile && !busy)
    status("После старта ник нельзя будет сменить");
});
function displayProfile() {
  nick.readOnly = online && !!profile;
  if (nick.readOnly) nick.value = profile.nickname;
  showOnlineScore(online ? (profile?.mmr ?? 0) : null);
  $("modeSwitch").textContent = online ? "Играть локально" : "Включить онлайн";
  $("modeLabel").textContent = online ? "Рейтинг" : "Локально";
  $("modeLabel").classList.toggle("connected", online);
}
function renderTop(rows) {
  const list = $("leaders");
  list.replaceChildren();
  for (const [i, row] of rows.entries()) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const value = document.createElement("span");
    name.textContent = row.nickname;
    value.textContent = row.mmr + " MMR";
    li.append(String(i + 1).padStart(2, "0"), name, value);
    if (row.nickname === profile?.nickname) li.className = "me";
    list.append(li);
  }
  $("boardInfo").textContent = rows.length ? "" : "Пока нет результатов";
}
async function top() {
  renderTop(await rpc("top"));
}
async function refresh() {
  if (
    !enabled ||
    loading ||
    document.hidden ||
    document.body.classList.contains("playing")
  )
    return;
  loading = true;
  try {
    await top();
  } catch {
    $("boardInfo").textContent = "Топ временно недоступен";
  } finally {
    loading = false;
  }
}
function hold(value) {
  busy = value;
  $("modeSwitch").disabled = value;
  $("play").disabled = value || !ready;
}
async function connect() {
  if (!enabled || busy) return;
  hold(true);
  try {
    const rows = await rpc("top");
    const s = await session();
    profile = s ? await rpc("profile", {}, s) : null;
    online = true;
    displayProfile();
    renderTop(rows);
    if (s) {
      try {
        pending ??= JSON.parse(localStorage.getItem(pendingKey(s.user.id)));
      } catch {}
      if (pending) {
        await submit(s);
        renderTop(await rpc("top"));
      }
    }
    status(
      profile
        ? "Ник закреплён за аккаунтом"
        : "При первом старте ник закрепится за этим браузером",
    );
  } catch {
    online = false;
    displayProfile();
    $("boardInfo").textContent = "Онлайн недоступен";
    status(pending ? "Результат ожидает отправки" : "Доступен локальный режим");
  } finally {
    hold(false);
  }
}
$("modeSwitch").onclick = () => {
  if (busy) return;
  if (!online) {
    connect();
    return;
  }
  online = false;
  displayProfile();
  status("Очки остаются в этом браузере");
};
$("boardToggle").onclick = () => {
  $("board").classList.toggle("expanded");
  const open = $("boardDetails").getClientRects().length > 0;
  $("boardToggle").setAttribute("aria-expanded", String(open));
  if (open) refresh();
};
export function readyToPlay() {
  ready = true;
  $("play").disabled = busy;
}
export function starting() {
  return busy;
}
export function prepareRaid(play) {
  if (busy) return;
  resetBoard();
  if (!online) {
    run = null;
    play();
    return;
  }
  const name = nick.value.trim().normalize("NFC");
  if (!/^[A-Za-zА-Яа-яЁё0-9_. -]{1,18}$/.test(name) || name.includes("  ")) {
    status("Ник до 18 знаков. Буквы, цифры, пробел, точка, _ или -");
    nick.focus();
    return;
  }
  register(name, play);
}
async function register(name, play) {
  hold(true);
  nick.readOnly = true;
  status("Подключаемся…");
  try {
    const s = await session(true);
    if (pending) await submit(s);
    profile = await rpc("start", { p_nickname: name }, s);
    owner = s.user.id;
    run = { p_id: profile.id, p_pudges: 0, p_bosses: 0 };
    displayProfile();
    status("Рейтинговый рейд");
  } catch (error) {
    if (error.message === "NAME_LOCKED") {
      try {
        profile = await rpc("profile", {}, await session());
        displayProfile();
      } catch {}
    }
    nick.readOnly = !!profile;
    status(
      {
        NAME_TAKEN: "Ник уже занят. Выбери другой",
        NAME_LOCKED: "Используй закреплённый ник",
        INVALID_NAME: "Проверь ник",
      }[error.message] ??
        (pending
          ? "Предыдущий результат ожидает отправки"
          : "Ошибка входа. Повтори или выбери локальную игру"),
    );
    if (!profile) nick.focus();
    return;
  } finally {
    hold(false);
  }
  play();
}
export function countKill(elite) {
  if (run) run[elite ? "p_bosses" : "p_pudges"]++;
}
export function abandonRaid() {
  run = null;
}
async function submit(s) {
  if (!s || pending.owner !== s.user.id) throw Error("SESSION_CHANGED");
  let answer;
  try {
    answer = await rpc("finish", pending.result, s);
  } catch (error) {
    if (["UNKNOWN_RAID", "INVALID_RESULT"].includes(error.message)) {
      pending = null;
      try {
        localStorage.removeItem(pendingKey(s.user.id));
      } catch {}
    }
    throw error;
  }
  const { mmr, gain } = answer;
  pending = null;
  try {
    localStorage.removeItem(pendingKey(s.user.id));
  } catch {}
  profile.mmr = mmr;
  if (online) displayProfile();
  return gain;
}
export async function finishRaid(wave) {
  if (!run) return;
  const result = { ...run, p_wave: wave };
  run = null;
  hold(true);
  status("Сохраняем результат…");
  const label = $("ratingResult");
  label.textContent = "Сохраняем результат…";
  try {
    pending = { owner, result };
    try {
      localStorage.setItem(pendingKey(owner), JSON.stringify(pending));
    } catch {}
    const s = await session();
    const gain = await submit(s);
    label.textContent =
      "+" + gain + " MMR за рейд · Всего " + profile.mmr + " MMR";
    status("Результат сохранён");
    refresh();
  } catch (error) {
    if (["UNKNOWN_RAID", "INVALID_RESULT"].includes(error.message)) {
      label.textContent = "Сервер отклонил результат";
    } else label.textContent = "Сбой связи. Повтор при следующем входе";
    status(label.textContent);
  } finally {
    hold(false);
  }
}
const wide = matchMedia("(min-height:651px) and (min-width:851px)");
function resetBoard() {
  $("board").classList.remove("expanded");
  $("boardToggle").setAttribute("aria-expanded", String(wide.matches));
}
export function initOnline() {
  wide.addEventListener("change", resetBoard);
  resetBoard();
  if (!enabled) {
    $("board").hidden = true;
    return;
  }
  connect();
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", refresh);
  $("back").addEventListener("click", refresh);
}
