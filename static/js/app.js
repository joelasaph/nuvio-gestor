/* ═══════════════════════════════════════════════════════════
   Nuvio Cloud — app.js
   Consome a API REST hospedada no Railway via fetch()
   Sessões gerenciadas no Upstash Redis (server-side)
   ═══════════════════════════════════════════════════════════ */

const API = "/api/tasks";
let tasks = [], curView = "list", curFilt = "todas", editId = null;
let chCat, chPrio, chBar;

const CATS  = { trabalho:"💼 Trabalho", estudo:"📚 Estudo", pessoal:"🏠 Pessoal", saude:"💪 Saúde", outro:"📌 Outro" };
const PRIOS = { alta:"🔴 Alta", media:"🟡 Média", baixa:"🟢 Baixa" };
const PORD  = { alta:0, media:1, baixa:2 };
const CCOLS = ["#5b6af0","#30a46c","#f59e0b","#e5484d","#888780"];
const PCOLS = ["#e5484d","#f59e0b","#30a46c"];

/* ── Auth ──────────────────────────────────────────────── */
async function initUser() {
  const res = await fetch("/api/auth/me");
  if (!res.ok) { window.location.href = "/login"; return; }
  const d = await res.json();
  document.getElementById("nav-nome").textContent = d.nome;
  const av = document.getElementById("nav-av");
  if (d.avatar) {
    av.innerHTML = `<img src="${d.avatar}" alt="avatar" style="width:100%;height:100%;border-radius:50%;object-fit:cover"/>`;
  } else {
    av.textContent = d.nome.charAt(0).toUpperCase();
  }
}

async function doLogout() {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "/";
}

async function uploadAvatar(input) {
  if (!input.files[0]) return;
  const fd = new FormData();
  fd.append("avatar", input.files[0]);
  const res = await fetch("/api/auth/avatar", { method: "POST", body: fd });
  if (res.ok) {
    const d = await res.json();
    const av = document.getElementById("nav-av");
    av.innerHTML = `<img src="${d.avatar_url}" alt="avatar" style="width:100%;height:100%;border-radius:50%;object-fit:cover"/>`;
  }
}

/* ── Tasks CRUD ────────────────────────────────────────── */
async function loadTasks() {
  const res = await fetch(API);
  if (!res.ok) return;
  tasks = await res.json();
  render();
}

async function addTask() {
  clearErr();
  const titulo     = document.getElementById("nt").value.trim();
  const descricao  = document.getElementById("nd").value.trim();
  const categoria  = document.getElementById("nc").value;
  const prioridade = document.getElementById("np").value;
  const prazo      = document.getElementById("nz").value || null;

  if (!titulo) { showErr("O título é obrigatório."); return; }

  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titulo, descricao, categoria, prioridade, prazo }),
  });
  if (!res.ok) { const e = await res.json(); showErr(e.erro); return; }

  document.getElementById("nt").value = "";
  document.getElementById("nd").value = "";
  document.getElementById("nz").value = "";
  await loadTasks();
}

async function toggleTask(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  await fetch(`${API}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ concluida: !t.concluida }),
  });
  await loadTasks();
}

async function delTask(id) {
  if (!confirm("Excluir esta tarefa?")) return;
  await fetch(`${API}/${id}`, { method: "DELETE" });
  await loadTasks();
}

function openEdit(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  editId = id;
  document.getElementById("mt").value   = t.titulo;
  document.getElementById("md").value   = t.descricao || "";
  document.getElementById("mc").value   = t.categoria;
  document.getElementById("mp").value   = t.prioridade;
  document.getElementById("mz").value   = (t.prazo || "").substring(0, 10);
  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
  editId = null;
}

async function saveEdit() {
  const t = tasks.find(x => x.id === editId);
  if (!t) return;
  await fetch(`${API}/${editId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      titulo:     document.getElementById("mt").value.trim() || t.titulo,
      descricao:  document.getElementById("md").value.trim(),
      categoria:  document.getElementById("mc").value,
      prioridade: document.getElementById("mp").value,
      prazo:      document.getElementById("mz").value || null,
      concluida:  t.concluida,
    }),
  });
  closeModal();
  await loadTasks();
}

/* ── Filtros ───────────────────────────────────────────── */
function setFilt(btn, f) {
  document.querySelectorAll(".fpill").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  curFilt = f;
  render();
}

function getFiltered() {
  const q    = (document.getElementById("fsearch").value || "").toLowerCase();
  const sort = document.getElementById("fsort").value;

  let list = tasks.filter(t => {
    if (q && !t.titulo.toLowerCase().includes(q) &&
             !(t.descricao || "").toLowerCase().includes(q)) return false;
    if (curFilt === "pendentes")  return !t.concluida;
    if (curFilt === "concluidas") return  t.concluida;
    if (curFilt === "atrasadas")  return isOver(t);
    return true;
  });

  if (sort === "prio")  list.sort((a, b) => PORD[a.prioridade] - PORD[b.prioridade]);
  else if (sort === "prazo") list.sort((a, b) => {
    if (!a.prazo && !b.prazo) return 0;
    if (!a.prazo) return 1;
    if (!b.prazo) return -1;
    return String(a.prazo).localeCompare(String(b.prazo));
  });
  else list = [...list].reverse();
  return list;
}

/* ── Views ─────────────────────────────────────────────── */
function setView(v) {
  curView = v;
  ["list","kanban","stats"].forEach(k => {
    document.getElementById("view-"+k).classList.toggle("hidden", k !== v);
    document.getElementById("vsw-"+k).classList.toggle("active", k === v);
  });
  render();
}

function render() {
  // Stats globais
  const total = tasks.length;
  const done  = tasks.filter(t => t.concluida).length;
  const pct   = total ? Math.round(done / total * 100) : 0;
  document.getElementById("s-tot").textContent  = total;
  document.getElementById("s-pend").textContent = total - done;
  document.getElementById("s-done").textContent = done;
  document.getElementById("s-over").textContent = tasks.filter(isOver).length;
  document.getElementById("prog-pct").textContent  = pct + "%";
  document.getElementById("prog-fill").style.width = pct + "%";

  if (curView === "list")   renderList();
  if (curView === "kanban") renderKanban();
  if (curView === "stats")  renderStats();
}

/* ── Lista ─────────────────────────────────────────────── */
function renderList() {
  const list = getFiltered();
  const el   = document.getElementById("tlist");
  if (!list.length) {
    el.innerHTML = '<p class="empty-msg">Nenhuma tarefa encontrada.</p>';
    return;
  }
  el.innerHTML = list.map(t => `
    <div class="task-item${t.concluida ? " done" : ""}${isOver(t) ? " over" : ""}">
      <div class="task-chk${t.concluida ? " on" : ""}"
           onclick="toggleTask(${t.id})" role="checkbox" aria-checked="${!!t.concluida}"></div>
      <div class="task-body">
        <div class="ttl">${esc(t.titulo)}</div>
        ${t.descricao ? `<div class="tdsc">${esc(t.descricao)}</div>` : ""}
        <div class="tmeta">
          <span class="badge ${prioClass(t.prioridade)}">${PRIOS[t.prioridade]}</span>
          <span class="badge ${catClass(t.categoria)}">${CATS[t.categoria]}</span>
          ${dlBadge(t)}
        </div>
      </div>
      <div class="task-btns">
        <button class="tbtn edt" onclick="openEdit(${t.id})" aria-label="Editar">✏️</button>
        <button class="tbtn del" onclick="delTask(${t.id})" aria-label="Excluir">🗑️</button>
      </div>
    </div>`).join("");
}

/* ── Kanban ─────────────────────────────────────────────── */
function renderKanban() {
  ["alta","media","baixa"].forEach(p => {
    const items = tasks.filter(t => t.prioridade === p);
    document.getElementById("kn" + p[0]).textContent = items.length;
    document.getElementById("k"  + p[0]).innerHTML = items.length
      ? items.map(t => `
          <div class="kcard">
            ${esc(t.titulo)}
            <div class="kcard-meta">
              <span class="badge ${catClass(t.categoria)}" style="font-size:9px">${CATS[t.categoria]}</span>
              ${dlBadge(t)}
              ${t.concluida ? '<span style="font-size:9px;color:#30a46c;font-weight:600">✓</span>' : ""}
            </div>
          </div>`).join("")
      : '<p class="kmt">Nenhuma tarefa</p>';
  });
}

/* ── Stats / Charts ────────────────────────────────────── */
function renderStats() {
  const cats  = Object.keys(CATS);
  const cd    = cats.map(c => tasks.filter(t => t.categoria === c).length);
  const cdon  = cats.map(c => {
    const a = tasks.filter(t => t.categoria === c);
    return a.length ? Math.round(a.filter(t => t.concluida).length / a.length * 100) : 0;
  });
  const pd = [
    tasks.filter(t => t.prioridade === "alta").length,
    tasks.filter(t => t.prioridade === "media").length,
    tasks.filter(t => t.prioridade === "baixa").length,
  ];

  if (chCat)  chCat.destroy();
  if (chPrio) chPrio.destroy();
  if (chBar)  chBar.destroy();

  chCat = new Chart(document.getElementById("cc"), {
    type: "doughnut",
    data: { labels: cats.map(c => CATS[c]), datasets: [{ data: cd, backgroundColor: CCOLS, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });

  chPrio = new Chart(document.getElementById("cp"), {
    type: "doughnut",
    data: { labels: ["Alta","Média","Baixa"], datasets: [{ data: pd, backgroundColor: PCOLS, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });

  chBar = new Chart(document.getElementById("cbar"), {
    type: "bar",
    data: {
      labels: cats.map(c => CATS[c]),
      datasets: [{ label: "% concluída", data: cdon, backgroundColor: "#5b6af0", borderRadius: 4, borderSkipped: false }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { min: 0, max: 100, ticks: { callback: v => v + "%" } }, x: { grid: { display: false } } },
    },
  });

  document.getElementById("lcat").innerHTML =
    cats.map((c,i) => `<span><span class="ldot" style="background:${CCOLS[i]}"></span>${CATS[c]} (${cd[i]})</span>`).join("");
  document.getElementById("lprio").innerHTML =
    ["Alta","Média","Baixa"].map((l,i) => `<span><span class="ldot" style="background:${PCOLS[i]}"></span>${l} (${pd[i]})</span>`).join("");
}

/* ── Utilitários ─────────────────────────────────────────── */
function today() { return new Date().toISOString().split("T")[0]; }
function isOver(t) { return t.prazo && !t.concluida && String(t.prazo).substring(0,10) < today(); }
function esc(s) { return (s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

function prioClass(p) { return { alta:"pa", media:"pm", baixa:"pb" }[p] || "pm"; }
function catClass(c)  { return { trabalho:"ct", estudo:"ce", pessoal:"cpe", saude:"cs", outro:"co" }[c] || "co"; }

function dlBadge(t) {
  if (!t.prazo) return "";
  const prazo = String(t.prazo).substring(0, 10);
  const diff  = Math.round((new Date(prazo) - new Date(today())) / 86400000);
  const fmt   = d => { const [y,m,dd] = d.split("-"); return `${dd}/${m}/${y}`; };
  if (t.concluida)  return `<span class="dl dl-ok">📅 ${fmt(prazo)}</span>`;
  if (diff < 0)     return `<span class="dl dl-ov">⚠️ ${Math.abs(diff)}d atrasada</span>`;
  if (diff === 0)   return `<span class="dl dl-sn">📅 Hoje!</span>`;
  if (diff <= 2)    return `<span class="dl dl-sn">📅 ${diff}d restante${diff > 1 ? "s" : ""}</span>`;
  return `<span class="dl dl-ok">📅 ${fmt(prazo)}</span>`;
}

function showErr(msg) { const e = document.getElementById("ferr"); e.textContent = msg; }
function clearErr()   { document.getElementById("ferr").textContent = ""; }

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", async () => {
  await initUser();
  await loadTasks();
  document.getElementById("nt").addEventListener("keydown", e => { if (e.key === "Enter") addTask(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
});
