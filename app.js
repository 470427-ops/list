// Путевой лист водителя — простое локальное хранилище (localStorage).
// Никаких серверов, никаких внешних API. Всё работает офлайн.

const STORAGE_PROFILE = "waybill_profile_v1";
const STORAGE_LIST = "waybill_entries_v1";

function loadProfile() {
  try { return JSON.parse(localStorage.getItem(STORAGE_PROFILE)) || {}; }
  catch (e) { return {}; }
}
function saveProfile(p) {
  localStorage.setItem(STORAGE_PROFILE, JSON.stringify(p));
}
function loadEntries() {
  try { return JSON.parse(localStorage.getItem(STORAGE_LIST)) || []; }
  catch (e) { return []; }
}
function saveEntries(list) {
  localStorage.setItem(STORAGE_LIST, JSON.stringify(list));
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1600);
}

function refreshHeader() {
  const p = loadProfile();
  const nameEl = document.getElementById("driverHeaderName");
  const subEl = document.getElementById("driverHeaderSub");
  if (p.name) {
    nameEl.textContent = p.name;
    subEl.textContent = p.tab ? `Таб. № ${p.tab}` : "Профиль сохранён";
  } else {
    nameEl.textContent = "Путевой лист водителя";
    subEl.textContent = "Заполните профиль на вкладке «Профиль»";
  }
}

function fillProfileForm() {
  const p = loadProfile();
  document.getElementById("p_name").value = p.name || "";
  document.getElementById("p_tab").value = p.tab || "";
  document.getElementById("p_park").value = p.park || "";
}

function switchTab(tab) {
  document.querySelectorAll("nav button").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === tab)
  );
  ["profile", "new", "list"].forEach(t => {
    document.getElementById("tab-" + t).style.display = (t === tab) ? "block" : "none";
  });
  if (tab === "list") renderList();
}

function renderList() {
  const list = loadEntries().slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const container = document.getElementById("waybillList");
  if (!list.length) {
    container.innerHTML = '<div class="empty">Пока нет сохранённых путевых листов</div>';
    return;
  }
  container.innerHTML = list.map(e => {
    const status = (e.odoEnd && e.end) ? "closed" : "open";
    const km = (e.odoStart && e.odoEnd) ? (Number(e.odoEnd) - Number(e.odoStart)) : null;
    return `
      <div class="waybill-item">
        <div>
          <div class="num">${escapeHtml(e.wbNum || "без номера")} · Маршрут ${escapeHtml(e.route || "—")}</div>
          <div class="meta">${escapeHtml(e.date || "")} · Борт ${escapeHtml(e.garage || "—")} · ${km !== null ? km + " км" : "пробег не указан"}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
          <span class="status-pill ${status}">${status === "closed" ? "закрыт" : "открыт"}</span>
          <button data-id="${e.id}" class="delBtn" style="background:none;border:none;color:#c33;font-size:12px;cursor:pointer;">удалить</button>
        </div>
      </div>`;
  }).join("");

  container.querySelectorAll(".delBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!confirm("Удалить эту запись?")) return;
      const list = loadEntries().filter(e => e.id !== btn.dataset.id);
      saveEntries(list);
      renderList();
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function clearNewForm() {
  ["n_garage","n_plate","n_route","n_exit","n_wb_num","n_start","n_end",
   "n_odo_start","n_odo_end","n_notes"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("n_precheck").checked = false;
  document.getElementById("n_postcheck").checked = false;
  document.getElementById("n_date").value = new Date().toISOString().slice(0,10);
}

function exportCsv() {
  const list = loadEntries();
  if (!list.length) { showToast("Нет данных для экспорта"); return; }
  const headers = ["Дата","№ ПЛ","Маршрут","Выход","Гаражный №","Гос.номер",
                    "Выезд","Возврат","Одометр нач.","Одометр кон.","Предрейсовый","Послерейсовый","Примечания"];
  const rows = list.map(e => [
    e.date, e.wbNum, e.route, e.exit, e.garage, e.plate,
    e.start, e.end, e.odoStart, e.odoEnd,
    e.precheck ? "да" : "нет", e.postcheck ? "да" : "нет", (e.notes || "").replace(/\n/g," ")
  ]);
  const csv = [headers, ...rows].map(r =>
    r.map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(";")
  ).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `waybills_${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- wiring ---
document.addEventListener("DOMContentLoaded", () => {
  fillProfileForm();
  refreshHeader();
  clearNewForm();

  document.querySelectorAll("nav button").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("saveProfile").addEventListener("click", () => {
    const p = {
      name: document.getElementById("p_name").value.trim(),
      tab: document.getElementById("p_tab").value.trim(),
      park: document.getElementById("p_park").value.trim(),
    };
    saveProfile(p);
    refreshHeader();
    showToast("Профиль сохранён");
  });

  document.getElementById("saveWaybill").addEventListener("click", () => {
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      garage: document.getElementById("n_garage").value.trim(),
      plate: document.getElementById("n_plate").value.trim(),
      route: document.getElementById("n_route").value.trim(),
      exit: document.getElementById("n_exit").value.trim(),
      date: document.getElementById("n_date").value,
      wbNum: document.getElementById("n_wb_num").value.trim(),
      start: document.getElementById("n_start").value,
      end: document.getElementById("n_end").value,
      odoStart: document.getElementById("n_odo_start").value,
      odoEnd: document.getElementById("n_odo_end").value,
      precheck: document.getElementById("n_precheck").checked,
      postcheck: document.getElementById("n_postcheck").checked,
      notes: document.getElementById("n_notes").value.trim(),
    };
    const list = loadEntries();
    list.push(entry);
    saveEntries(list);
    clearNewForm();
    showToast("Путевой лист сохранён");
    switchTab("list");
  });

  document.getElementById("exportCsv").addEventListener("click", exportCsv);

  // offline indicator
  const banner = document.getElementById("offlineBanner");
  function updateOnlineStatus() {
    banner.classList.toggle("show", !navigator.onLine);
  }
  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  updateOnlineStatus();

  // register service worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
});
