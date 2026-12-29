const MAX_POPULATION = 2000;

let state = { persons: [], pendingQueue: [] };
let role = "Gast";
let privacyMode = false;
let selectedId = state.persons[0]?.id || null;
let activeTab = "details";
let editingId = null;
let zoom = 1;
let pan = { x: 24, y: 24 };
let draggingPan = false;
let dragStart = { x: 0, y: 0 };

function displayName(p) {
  if (privacyMode && p.living) return "Lebende Person (geschützt)";
  return p.name;
}

let linkProblems = [];
const lifeText = p => `${p.birthYear || "?"}${p.living ? " – lebt" : p.deathYear ? " – " + p.deathYear : ""}`;
function computePositions(persons) {
  const byId = new Map(persons.map(p => [p.id, p]));
  const gen = new Map(persons.map(p => [p.id, 0]));
  // Partner bilden eine Gruppe; widersprüchliche Verknüpfungen werden übersprungen und gemeldet.
  linkProblems = [];
  const name = id => byId.get(id).name;
  const group = new Map(persons.map(p => [p.id, p.id]));
  const root = id => group.get(id) === id ? id : root(group.get(id));
  const below = new Map(); // Gruppe -> Gruppen der Kinder
  const reaches = (from, to, seen = new Set()) => from === to ||
    [...(below.get(from) || [])].some(n => !seen.has(n) && seen.add(n) && reaches(n, to, seen));
  const parentPairs = persons.flatMap(p => [p.fatherId, p.motherId].filter(id => byId.has(id)).map(id => [id, p.id]));
  const isAncestor = (x, y, seen = new Set()) => parentPairs.some(([par, kid]) =>
    kid === y && !seen.has(par) && seen.add(par) && (par === x || isAncestor(x, par, seen)));
  persons.forEach(p => {
    const q = p.spouseId;
    if (!byId.has(q)) return;
    if (q === p.id || isAncestor(p.id, q) || isAncestor(q, p.id)) linkProblems.push(`${name(p.id)} / ${name(q)}: Partner und zugleich Eltern/Kind`);
    else group.set(root(p.id), root(q));
  });
  persons.forEach(p => {
    const q = p.siblingId;
    if (byId.has(q) && !isAncestor(p.id, q) && !isAncestor(q, p.id)) group.set(root(p.id), root(q));
  });
  parentPairs.forEach(([par, kid]) => {
    const a = root(par), c = root(kid);
    if (reaches(c, a)) linkProblems.push(`${name(par)} ist als Elternteil von ${name(kid)} eingetragen`);
    else (below.get(a) || below.set(a, new Set()).get(a)).add(c);
  });
  const depth = new Map();
  const push = (g, d) => {
    if ((depth.get(g) ?? -1) >= d) return;
    depth.set(g, d);
    (below.get(g) || []).forEach(n => push(n, d + 1));
  };
  persons.forEach(p => push(root(p.id), 0));
  persons.forEach(p => gen.set(p.id, depth.get(root(p.id))));
  const rows = [];
  persons.forEach(p => (rows[gen.get(p.id)] ||= []).push(p));
  const pos = new Map();
  rows.forEach((row, g) => {
    // Unter die Eltern sortieren, Partner direkt daneben stellen.
    const wish = p => {
      const xs = [p.fatherId, p.motherId].map(id => pos.get(id)?.x).filter(x => x !== undefined);
      return xs.length ? xs.reduce((a, b) => a + b) / xs.length : null;
    };
    const placed = new Set();
    const units = [];
    row.forEach(p => {
      if (placed.has(p.id)) return;
      const unit = [p, ...row.filter(q => q.id !== p.id && !placed.has(q.id) && (q.id === p.spouseId || q.spouseId === p.id))];
      // Bei mehreren Partnern steht die gemeinsame Person in der Mitte.
      if (unit.length > 2) unit.splice(1, 0, unit.shift());
      unit.forEach(q => placed.add(q.id));
      const w = unit.map(wish).filter(x => x !== null);
      units.push({ unit, x: w.length ? w.reduce((a, b) => a + b) / w.length : null });
    });
    const year = u => Math.min(...u.unit.map(q => q.birthYear || 9999));
    units.sort((a, b) => (a.x ?? 1e9) - (b.x ?? 1e9) || year(a) - year(b));
    let next = 60;
    units.forEach(({ unit, x }) => {
      let at = Math.max(next, x === null ? next : x - (unit.length - 1) * 125);
      unit.forEach(q => { pos.set(q.id, { x: at, y: 70 + g * 175 }); at += 250; });
      next = at + 20;
    });
  });
  return pos;
}

function filteredPersons() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const range = document.getElementById("centuryFilter").value;
  return state.persons.filter(p => {
    const matchesQ = !q || (privacyMode && p.living ? [p.clan] : [p.name, p.houseName, p.clan, p.birthYear, p.notes, p.country, p.city, p.village])
      .filter(Boolean).some(v => String(v).toLowerCase().includes(q));
    let matchesRange = true;
    if (range !== "all" && p.birthYear) {
      const [start, end] = range.split("-").map(Number);
      matchesRange = p.birthYear >= start && p.birthYear <= end;
    }
    return matchesQ && matchesRange;
  });
}

function render() {
  const list = filteredPersons();
  const pos = computePositions(list);
  const nodesLayer = document.getElementById("nodesLayer");
  const edgesSvg = document.getElementById("edgesSvg");
  nodesLayer.innerHTML = "";
  edgesSvg.innerHTML = "";

  const pairs = new Set();
  list.forEach(p => {
    const a = pos.get(p.id), b = pos.get(p.spouseId);
    const key = [p.id, p.spouseId].sort().join("|");
    if (!a || !b || pairs.has(key)) return;
    pairs.add(key);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const [l, r] = a.x < b.x ? [a, b] : [b, a];
    Object.entries({ x1: l.x + 210, y1: l.y + 40, x2: r.x, y2: r.y + 40, stroke: "#9a5b13", "stroke-width": 3 })
      .forEach(([n, v]) => line.setAttribute(n, v));
    edgesSvg.appendChild(line);
  });

  list.forEach(p => {
    const pt = pos.get(p.id);
    if (!pt) return;
    [p.fatherId, p.motherId].filter(Boolean).forEach(pid => {
      const parentPt = pos.get(pid);
      if (!parentPt) return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const x1 = parentPt.x + 105, y1 = parentPt.y + 92;
      const x2 = pt.x + 105, y2 = pt.y;
      const midY = (y1 + y2) / 2;
      line.setAttribute("d", `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", "#8c968f");
      line.setAttribute("stroke-width", "2");
      edgesSvg.appendChild(line);
    });

    const card = document.createElement("div");
    card.className = "person-card" + (p.id === selectedId ? " selected" : "");
    card.style.left = pt.x + "px";
    card.style.top = pt.y + "px";
    const years = lifeText(p);
    card.innerHTML = `
      ${photoTag(p, 40)}<div class="person-name">${escapeHtml(displayName(p))}</div>
      <div class="person-meta">${escapeHtml(years)} · ${escapeHtml(p.clan || "Ohne Stamm")}</div>
      ${p.houseName && !(privacyMode && p.living) ? `<div class="person-house">${escapeHtml(p.houseName)}</div>` : ""}
    `;
    card.addEventListener("click", (e) => { e.stopPropagation(); selectedId = p.id; renderSidePanel(); render(); });
    nodesLayer.appendChild(card);
  });

  document.getElementById("world").style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  document.getElementById("zoomLabel").textContent = Math.round(zoom * 100) + "%";
  document.getElementById("queueCount").textContent = state.pendingQueue.length;
  document.getElementById("roleBadge").textContent = "Rolle: " + role;
  document.getElementById("btnPrivacy").textContent = "Datenschutz: " + (privacyMode ? "AN" : "AUS");

  const clans = new Set(state.persons.map(p => p.clan).filter(Boolean));
  const years = state.persons.map(p => p.birthYear).filter(Boolean);
  const span = years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—";
  document.getElementById("statsBar").innerHTML = `
    <span><strong>${state.persons.length}</strong> / ${MAX_POPULATION} Personen</span>
    <span><strong>${clans.size}</strong> Stämme/Höfe</span>
    <span>Zeitraum: <strong>${span}</strong></span>
    <span>Offene Einreichungen: <strong>${state.pendingQueue.length}</strong></span>
  `;
  renderSidePanel();
}

function renderSidePanel() {
  const box = document.getElementById("tabContent");
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === activeTab));

  if (activeTab === "details") {
    const p = state.persons.find(x => x.id === selectedId);
    if (!p) { box.innerHTML = `<p class="muted">Keine Person ausgewählt.</p>`; return; }
    const nameOf = id => {
      const found = state.persons.find(x => x.id === id);
      return found ? displayName(found) : "—";
    };
    box.innerHTML = `
      <div class="card-box">
        ${photoTag(p, 96)}
        <h3 style="margin:0 0 6px;">${escapeHtml(displayName(p))}</h3>
        <div class="muted">${escapeHtml(privacyMode && p.living ? "geschützt" : p.houseName || "Kein Hausname")} · ${escapeHtml(p.clan || "Kein Stamm")}</div>
        <p style="margin:8px 0;clear:both;"><strong>Geboren:</strong> ${p.birthDate && !(privacyMode && p.living) ? escapeHtml(p.birthDate.split("-").reverse().join(".")) : (p.birthYear || "?")}</p>
        <p style="margin:8px 0;"><strong>Lebensdaten:</strong> ${lifeText(p)}</p>
        <p style="margin:4px 0;"><strong>Vater:</strong> ${escapeHtml(nameOf(p.fatherId))}</p>
        <p style="margin:4px 0;"><strong>Mutter:</strong> ${escapeHtml(nameOf(p.motherId))}</p>
        <p style="margin:4px 0;"><strong>Partner:</strong> ${escapeHtml(nameOf(p.spouseId))}</p>
        <p style="margin:8px 0 0;">${escapeHtml(privacyMode && p.living ? "" : p.notes || "Keine Chronik-Notizen.")}</p>
      </div>
      <div class="relatives">
        ${p.fatherId ? "" : `<button class="btn" type="button" data-add="father">+ Vater</button>`}
        ${p.motherId ? "" : `<button class="btn" type="button" data-add="mother">+ Mutter</button>`}
        <button class="btn" type="button" data-add="partner">+ Partner/in</button>
        <button class="btn" type="button" data-add="sibling">+ Bruder/Schwester</button>
        <button class="btn" type="button" data-add="childOfFather">+ Kind (als Vater)</button>
        <button class="btn" type="button" data-add="childOfMother">+ Kind (als Mutter)</button>
      </div>
      ${(role !== "Admin" && p.createdBy === me?.id) ? `<button id="btnEditOwn" class="btn" type="button">Meinen Eintrag korrigieren</button>` : ""}
      ${(role === "Admin") ? `
        <div style="display:flex;gap:8px;">
          <button id="btnEditSelected" class="btn btn-sm" type="button">Bearbeiten</button>
          <button id="btnDeleteSelected" class="btn btn-sm" type="button">Löschen</button>
        </div>` : `<p class="muted">Neue Einträge prüft zuerst der Administrator.</p>`}
    `;
    box.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => addRelative(p, b.dataset.add)));
    document.getElementById("btnEditOwn")?.addEventListener("click", () => openPersonDialog(p));
    document.getElementById("btnEditSelected")?.addEventListener("click", () => openPersonDialog(p));
    document.getElementById("btnDeleteSelected")?.addEventListener("click", () => {
      deletePerson(p);
    });
  } else if (activeTab === "clans") {
    const map = new Map();
    state.persons.forEach(p => {
      const k = p.clan || "Ohne Stamm";
      map.set(k, (map.get(k) || 0) + 1);
    });
    box.innerHTML = [...map.entries()].sort((a,b) => b[1]-a[1]).map(([k, count]) =>
      `<div class="card-box"><strong>${escapeHtml(k)}</strong><div class="muted">${count} Einträge</div></div>`
    ).join("");
  } else if (activeTab === "members") {
    renderMembers(box);
  } else {
    if (!state.pendingQueue.length) {
      box.innerHTML = `<p class="muted">Keine offenen Einreichungen.</p>`;
      return;
    }
    box.innerHTML = state.pendingQueue.map((item, idx) => `
      <div class="card-box">
        <strong>${escapeHtml(displayName(item))}</strong> <span class="muted">(${item.birthYear || "?"})</span>
        <div class="muted">${escapeHtml(privacyMode && item.living ? "" : item.houseName || "")}</div>
        ${(role === "Admin") ? `
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button class="btn btn-sm btn-primary" onclick="approveQueue(${idx})">Freigeben</button>
            <button class="btn btn-sm" onclick="rejectQueue(${idx})">Ablehnen</button>
          </div>` : ""}
      </div>
    `).join("");
  }
}

function fillRelationSelects(currentId) {
  const opts = `<option value="">— Keine Auswahl —</option>` + state.persons
    .filter(p => p.id !== currentId)
    .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(displayName(p))} (${p.birthYear || "?"})</option>`)
    .join("");
  fatherSelect.innerHTML = opts;
  motherSelect.innerHTML = opts;
  spouseSelect.innerHTML = opts;
}

let pendingLink = null;
let pendingSibling = null;
let newPhoto = null;

// Nur selbst erzeugte, kleine JPEG-Bilder anzeigen.
function photoTag(p, size) {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p.photo || "") || (privacyMode && p.living)) return "";
  return `<img src="${p.photo}" alt="" style="width:${size}px;height:${size}px;object-fit:cover;border-radius:50%;float:left;margin-right:8px;">`;
}

function addRelative(p, type) {
  openPersonDialog(null);
  const f = document.getElementById("personForm");
  f.clan.value = p.clan || "";
  if (type === "sibling") { if (!p.fatherId && !p.motherId) pendingSibling = p.id; }
  if (type === "sibling") { f.fatherId.value = p.fatherId || ""; f.motherId.value = p.motherId || ""; }
  else if (type === "childOfFather") { f.fatherId.value = p.id; f.motherId.value = p.spouseId || ""; }
  else if (type === "childOfMother") { f.motherId.value = p.id; f.fatherId.value = p.spouseId || ""; }
  else if (type === "partner") f.spouseId.value = p.id;
  if (type === "father" || type === "mother" || type === "partner")
    pendingLink = { key: type === "partner" ? "spouseId" : type + "Id", id: p.id };
}

// Trägt die Gegenrichtung bei der bestehenden Person ein (nur Admin darf das).
async function applyLink(p) {
  const link = p.link || (p.spouseId ? { key: "spouseId", id: p.spouseId } : null);
  const target = link && state.persons.find(x => x.id === link.id);
  if (!target || target[link.key]) return;
  target[link.key] = p.id;
  check(await db.from("persons").update({ data: target }).eq("id", target.id));
}

function openPersonDialog(person = null) {
  pendingLink = null;
  pendingSibling = null;
  editingId = person ? person.id : null;
  fillRelationSelects(editingId);
  const f = document.getElementById("personForm");
  document.getElementById("dialogTitle").textContent = person ? "Person bearbeiten" : (role === "Gast" ? "Person einreichen (Prüfung)" : "Person erfassen");
  f.name.value = person?.name || "";
  f.houseName.value = person?.houseName || "";
  f.birthYear.value = person?.birthYear || "";
  f.birthDate.value = person?.birthDate || "";
  f.gender.value = person?.gender || "";
  f.deathYear.value = person?.deathYear || "";
  f.clan.value = person?.clan || "";
  f.fatherId.value = person?.fatherId || "";
  f.motherId.value = person?.motherId || "";
  f.spouseId.value = person?.spouseId || "";
  f.notes.value = person?.notes || "";
  f.living.checked = Boolean(person?.living);
  newPhoto = null;
  $("photoInput").value = "";
  f.removePhoto.checked = false;
  document.getElementById("personDialog").showModal();
}

document.getElementById("btnAddPerson").addEventListener("click", () => openPersonDialog(null));
document.getElementById("btnCancelDialog").addEventListener("click", () => document.getElementById("personDialog").close());

document.getElementById("personForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const entry = {
    id: editingId || ("p_" + Date.now()),
    name: f.name.value.trim(),
    houseName: f.houseName.value.trim(),
    birthYear: f.birthYear.value ? Number(f.birthYear.value) : null,
    deathYear: f.deathYear.value ? Number(f.deathYear.value) : null,
    clan: f.clan.value.trim(),
    fatherId: f.fatherId.value || null,
    motherId: f.motherId.value || null,
    spouseId: f.spouseId.value || null,
    notes: f.notes.value.trim(),
    birthPlace: f.birthPlace.value.trim(),
    residence: f.residence.value.trim(),
    country: f.country.value.trim(),
    city: f.city.value.trim(),
    village: f.village.value.trim(),
    living: f.living.checked
  };
  if (pendingLink) entry.link = pendingLink;
  entry.gender = f.gender.value || null;
  entry.siblingId = pendingSibling || [...state.persons, ...state.pendingQueue].find(x => x.id === editingId)?.siblingId || null;
  const status = role === "Admin" ? "approved" : "pending";
  if (status === "pending") activeTab = "queue"; else { selectedId = pendingLink ? pendingLink.id : entry.id; activeTab = "details"; }
  document.getElementById("personDialog").close();
  const old = [...state.persons, ...state.pendingQueue].find(x => x.id === editingId);
  if (old) { entry.createdBy = old.createdBy; if (old.link) entry.link = old.link; }
  entry.birthDate = f.birthDate.value || null;
  if (entry.birthDate) entry.birthYear = Number(entry.birthDate.slice(0, 4));
  if (newPhoto) entry.photo = newPhoto;
  else if (!f.removePhoto.checked) {
    if (old?.photo) entry.photo = old.photo;
  }
  savePersons([entry], status).then(() => {
    if (status === "pending" && entry.id !== myRow?.person_id) alert("Gesendet. Der Eintrag erscheint im Baum, sobald der Administrator ihn freigibt.");
  });
});

document.getElementById("btnPrivacy").addEventListener("click", () => { privacyMode = !privacyMode; render(); });
document.getElementById("searchInput").addEventListener("input", render);
document.getElementById("centuryFilter").addEventListener("change", render);
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => { activeTab = t.dataset.tab; renderSidePanel(); }));

document.getElementById("btnZoomIn").addEventListener("click", () => { zoom = Math.min(2, zoom + 0.15); render(); });
document.getElementById("btnZoomOut").addEventListener("click", () => { zoom = Math.max(0.35, zoom - 0.15); render(); });
document.getElementById("btnResetView").addEventListener("click", () => { zoom = 1; pan = { x: 24, y: 24 }; render(); });

const viewport = document.getElementById("viewport");
viewport.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".person-card")) return;
  draggingPan = true;
  dragStart = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  viewport.setPointerCapture(e.pointerId);
});
viewport.addEventListener("pointermove", (e) => {
  if (!draggingPan) return;
  pan = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
  document.getElementById("world").style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
});
viewport.addEventListener("pointerup", () => { draggingPan = false; });

document.getElementById("btnExportJson").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ortschronik-stammbaum-v021.json";
  a.click();
});

document.getElementById("importJsonInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file || role !== "Admin") return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.persons)) throw new Error("Keine Personenliste gefunden.");
    await savePersons(parsed.persons, "approved");
  } catch (err) { alert("Import fehlgeschlagen: " + err.message); }
});

document.getElementById("btnExportGedcom").addEventListener("click", () => {
  const lines = ["0 HEAD", "1 GEDC", "2 VERS 5.5.1", "1 CHAR UTF-8"];
  state.persons.forEach(p => {
    lines.push(`0 @${p.id}@ INDI`);
    lines.push(`1 NAME ${p.name.replace(/\s+/g, " ")}`);
    if (p.birthYear) lines.push(`1 BIRT`, `2 DATE ${p.birthYear}`);
    if (p.deathYear && !p.living) lines.push(`1 DEAT`, `2 DATE ${p.deathYear}`);
  });
  lines.push("0 TRLR");
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ortschronik-v021.ged";
  a.click();
});

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
}

// ---------- Online-Datenbank (Supabase) ----------
let db = null, me = null, members = [];
const $ = id => document.getElementById(id);
const msg = text => { $("loginMsg").textContent = text; };
const check = ({ data, error }) => { if (error) throw error; return data; };

async function run(task) {
  try { await task(); await reload(); }
  catch (err) { alert("Nicht gespeichert: " + err.message); }
}

async function reload() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const part = check(await db.from("persons").select("*").order("id").range(from, from + 999));
    rows.push(...part);
    if (part.length < 1000) break;
  }
  state.persons = rows.filter(r => r.status === "approved").map(r => ({ ...r.data, createdBy: r.created_by }));
  state.pendingQueue = rows.filter(r => r.status === "pending").map(r => ({ ...r.data, createdBy: r.created_by }));
  myRow = check(await db.from("members").select("*").eq("user_id", me.id).maybeSingle());
  if (role === "Admin") members = check(await db.from("members").select("*").order("name"));
  if (!state.persons.some(p => p.id === selectedId)) selectedId = state.persons[0]?.id || null;
  render();
}

function savePersons(list, status) {
  return run(async () => {
    const rows = list.map(p => ({ id: p.id, data: p, status, created_by: p.createdBy || me.id }));
    if (role === "Admin") check(await db.from("persons").upsert(rows));
    else if (list[0].createdBy) {
      const done = check(await db.from("persons").update({ data: list[0], status: list[0].id === myRow?.person_id ? "approved" : status }).eq("id", list[0].id).select());
      if (!done.length) throw new Error("Ändern ist noch nicht erlaubt (SQL für v021 fehlt).");
    } else check(await db.from("persons").insert(rows));
    if (role === "Admin") for (const p of list) await applyLink(p);
  });
}

function deletePerson(p) {
  if (!confirm(p.name + " wirklich löschen?")) return;
  run(async () => {
    for (const x of [...state.persons, ...state.pendingQueue]) {
      const keys = ["fatherId", "motherId", "spouseId", "siblingId"].filter(k => x[k] === p.id);
      if (!keys.length) continue;
      keys.forEach(k => x[k] = null);
      check(await db.from("persons").update({ data: x }).eq("id", x.id));
    }
    check(await db.from("persons").delete().eq("id", p.id));
  });
}

window.approveQueue = idx => run(async () => {
  const p = state.pendingQueue[idx];
  check(await db.from("persons").update({ status: "approved" }).eq("id", p.id));
  await applyLink(p);
});
window.rejectQueue = idx => {
  if (confirm("Einreichung wirklich ablehnen?")) run(async () =>
    check(await db.from("persons").delete().eq("id", state.pendingQueue[idx].id)));
};

function renderMembers(box) {
  box.innerHTML = members.map((m, i) => `<div class="card-box">
    <strong>${escapeHtml(m.name)}</strong><div class="muted">${escapeHtml(m.email)}</div>
    <div class="muted">${escapeHtml([m.country, m.city, m.village].filter(Boolean).join(" / "))}</div>
    ${m.role === "admin" ? "<div class=\"muted\">Administrator</div>" :
      `<button class="btn btn-sm" onclick="toggleMember(${i})">${m.approved ? "Sperren" : "Freischalten"}</button>`}
  </div>`).join("");
}
window.toggleMember = i => run(async () =>
  check(await db.from("members").update({ approved: !members[i].approved }).eq("user_id", members[i].user_id)));

async function enter() {
  const { data } = await db.auth.getSession();
  if (!data.session) return false;
  me = data.session.user;
  if (me.user_metadata?.lang) setLang(me.user_metadata.lang);
  const m = check(await db.from("members").select("*").eq("user_id", me.id).maybeSingle());
  if (!m) { msg("Konto vorhanden, aber noch nicht in der Mitgliederliste. Der Administrator muss den SQL-Befehl ausführen."); return true; }
  if (!m.approved) { msg("Angemeldet. Der Administrator muss dich noch freischalten, lade dann die Seite neu."); return true; }
  role = m.role === "admin" ? "Admin" : "Mitglied";
  document.querySelectorAll("[data-admin]").forEach(el => el.hidden = role !== "Admin");
  $("login").hidden = true;
  await reload();
  return true;
}

let registering = false;
function setMode(register) {
  registering = register;
  document.querySelectorAll("[data-register]").forEach(el => el.hidden = !register);
  ["loginPass2","loginName","regCountry","regCity","regVillage"].forEach(id => $(id).required = register);
  $("loginPass").autocomplete = register ? "new-password" : "current-password";
  $("loginTitle").textContent = register ? "Neu registrieren" : "Anmelden";
  $("btnAuth").textContent = register ? "Konto erstellen" : "Anmelden";
  $("btnMode").textContent = register ? "Zurück zum Anmelden" : "Noch kein Konto? Registrieren";
  msg("");
}

function explain(text) {
  if (/invalid login/i.test(text)) return "E-Mail oder Passwort stimmt nicht, oder es gibt noch kein Konto.";
  if (/not confirmed/i.test(text)) return "Die E-Mail-Adresse ist noch nicht bestätigt.";
  if (/already registered/i.test(text)) return "Für diese E-Mail gibt es schon ein Konto.";
  if (/security purposes|rate limit/i.test(text)) return "Zu viele Versuche. Warte bitte ein paar Minuten.";
  return text;
}

async function auth() {
  if (!db) return;
  const email = $("loginEmail").value.trim(), password = $("loginPass").value, name = $("loginName").value.trim();
  if (registering && password !== $("loginPass2").value) return msg("Die beiden Passwörter sind nicht gleich.");
  if (registering && !name) return msg("Bitte gib deinen Vor- und Nachnamen ein.");
  $("btnAuth").disabled = true;
  msg("Bitte warten …");
  try {
    const result = check(registering
      ? await db.auth.signUp({ email, password, options: { data: { name, lang, country: $("regCountry").value.trim(), city: $("regCity").value.trim(), village: $("regVillage").value.trim() } } })
      : await db.auth.signInWithPassword({ email, password }));
    if (registering && result.user?.identities?.length === 0) msg("Für diese E-Mail gibt es schon ein Konto.");
    else if (!await enter()) msg("Konto angelegt, aber noch nicht aktiv: Die E-Mail muss erst bestätigt werden. Schau in dein Postfach.");
  } catch (err) { msg("Das hat nicht geklappt: " + explain(err.message)); }
  finally { $("btnAuth").disabled = false; }
}
$("loginForm").addEventListener("submit", e => { e.preventDefault(); auth(); });
$("btnMode").addEventListener("click", () => setMode(!registering));
$("showPass").addEventListener("change", e => $("loginPass").type = $("loginPass2").type = e.target.checked ? "text" : "password");
$("btnLogout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });

render();
if (window.supabase && SUPABASE_URL.startsWith("https://")) {
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  enter().catch(err => msg("Verbindung fehlgeschlagen: " + err.message));
} else msg("Noch nicht eingerichtet: Trage deine Zugangsdaten in config.js ein (siehe README).");

// Handy: nach Tippen auf einen Reiter zum Inhalt springen
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  if (window.innerWidth <= 900) document.getElementById("tabContent").scrollIntoView({ behavior: "smooth" });
}));

// Foto verkleinern, bevor es gespeichert wird
$("photoInput").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height);
    const c = document.createElement("canvas");
    c.width = c.height = 220;
    c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 220, 220);
    newPhoto = c.toDataURL("image/jpeg", 0.7);
  } catch { alert("Dieses Bild kann nicht gelesen werden."); e.target.value = ""; }
});

// Eigene, noch nicht freigegebene (oder als Admin alle offenen) Einträge korrigieren
document.getElementById("tabContent").addEventListener("click", e => {
  const b = e.target.closest("[data-fix]");
  if (b) openPersonDialog(state.pendingQueue[b.dataset.fix]);
});
const renderSideOriginal = renderSidePanel;
renderSidePanel = function () {
  renderSideOriginal();
  if (activeTab !== "queue") return;
  const box = document.getElementById("tabContent");
  state.pendingQueue.forEach((p, i) => {
    if (role !== "Admin" && p.createdBy !== me?.id) return;
    box.insertAdjacentHTML("beforeend", `<button class="btn" type="button" data-fix="${i}">Korrigieren: ${escapeHtml(p.name)}</button> `);
  });
};

// Ausgewählte Person in die Bildmitte holen, Kinder anzeigen, Ortssuche nach Familien
let centered = null;
const renderBase = render;
render = function () {
  renderBase();
  const card = document.querySelector(".person-card.selected");
  if (!card || centered === selectedId) return;
  centered = selectedId;
  const view = document.getElementById("viewport");
  pan.x = view.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2) * zoom;
  pan.y = view.clientHeight / 2 - (card.offsetTop + card.offsetHeight / 2) * zoom;
  document.getElementById("world").style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
};

const PLACE = ["country", "city", "village"];
const familyOf = p => p.clan || p.name.trim().split(/\s+/).pop();
const sideBase = renderSidePanel;
renderSidePanel = function () {
  sideBase();
  const box = document.getElementById("tabContent");
  const person = (p, label) => `<button class="btn" type="button" data-go="${escapeHtml(p.id)}">${escapeHtml(label || displayName(p))}</button> `;
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  if (activeTab === "clans" && q) {
    const hits = state.persons.filter(p => PLACE.some(k => (p[k] || "").toLowerCase().includes(q)));
    if (!hits.length) return;
    const families = [...new Set(hits.map(familyOf))].sort();
    box.innerHTML = families.map(f => `<div class="card-box"><strong>${escapeHtml(f)}</strong><br>${
      hits.filter(p => familyOf(p) === f).map(p => person(p)).join("")}</div>`).join("");
  }
  if (activeTab !== "details") return;
  const p = state.persons.find(x => x.id === selectedId);
  if (!p) return;
  const kids = state.persons.filter(x => x.fatherId === p.id || x.motherId === p.id);
  const place = [p.country, p.city, p.village].filter(Boolean).join(" / ");
  [...box.querySelectorAll(".card-box")].find(c => c.querySelector("h3")).insertAdjacentHTML("beforeend",
    `${place ? `<p>${escapeHtml(place)}</p>` : ""}<p><strong>Kinder:</strong> ${kids.map(k => person(k)).join("") || "—"}</p>`);
};
document.getElementById("tabContent").addEventListener("click", e => {
  const b = e.target.closest("[data-go]");
  if (!b) return;
  selectedId = b.dataset.go; activeTab = "details"; render();
  document.getElementById("viewport").scrollIntoView({ behavior: "smooth" });
});

// Ortsfelder: beim Bearbeiten laden, bei neuen Personen aus dem eigenen Profil vorschlagen
const openBase = openPersonDialog;
openPersonDialog = function (p = null) {
  openBase(p);
  const f = document.getElementById("personForm");
  PLACE.forEach(k => f[k].value = (p ? p[k] : me?.user_metadata?.[k]) || "");
};
document.getElementById("searchInput").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  if (q.length > 2 && state.persons.some(p => PLACE.some(k => (p[k] || "").toLowerCase().includes(q)))) {
    activeTab = "clans"; renderSidePanel();
  }
});

// Widersprüche in den Details anzeigen
const sideBeforeCheck = renderSidePanel;
renderSidePanel = function () {
  sideBeforeCheck();
  if (activeTab !== "details" || !linkProblems.length || role !== "Admin") return;
  document.getElementById("tabContent").insertAdjacentHTML("afterbegin",
    `<div class="card-box" style="border-color:#9a5b13"><strong>Bitte prüfen (Bearbeiten):</strong><br>${linkProblems.map(escapeHtml).join("<br>")}</div>`);
};

// ---------- Doppelte Personen zusammenführen ----------
const dupName = p => p.name.toLowerCase().replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();
const sameYear = (a, b) => !a.birthYear || !b.birthYear || a.birthYear === b.birthYear;
function duplicateGroups(persons) {
  const groups = [];
  persons.forEach(p => {
    const g = groups.find(g => dupName(g[0]) === dupName(p) && g.every(x => sameYear(x, p)));
    g ? g.push(p) : groups.push([p]);
  });
  return groups.filter(g => g.length > 1);
}
// Vollständigsten Eintrag behalten, leere Felder ergänzen, Verbindungen umhängen.
function mergePlan(persons) {
  const list = persons.map(p => ({ ...p }));
  const score = p => Object.values(p).filter(Boolean).length + (p.photo ? 3 : 0) -
    (p.deathYear && p.deathYear < p.birthYear ? 10 : 0);
  const replace = new Map();
  duplicateGroups(list).forEach(g => {
    const [keep, ...rest] = [...g].sort((a, b) => score(b) - score(a));
    rest.forEach(x => {
      replace.set(x.id, keep.id);
      Object.keys(x).forEach(k => { if (!keep[k] && x[k] && k !== "deathYear") keep[k] = x[k]; });
    });
  });
  const keepers = list.filter(p => !replace.has(p.id));
  keepers.forEach(p => ["fatherId", "motherId", "spouseId", "siblingId"].forEach(k => {
    if (replace.has(p[k])) p[k] = replace.get(p[k]);
    if (p[k] === p.id) p[k] = null;
  }));
  return { keepers, remove: [...replace.keys()] };
}
async function mergeDuplicates() {
  const groups = duplicateGroups(state.persons);
  if (!confirm("Zusammenführen?\n\n" + groups.map(g => `${g[0].name}: ${g.length} → 1`).join("\n"))) return;
  const { keepers, remove } = mergePlan(state.persons);
  await run(async () => {
    check(await db.from("persons").upsert(keepers.map(p => ({ id: p.id, data: p, status: "approved", created_by: p.createdBy || me.id }))));
    for (const id of remove) check(await db.from("persons").delete().eq("id", id));
  });
}
const sideBeforeMerge = renderSidePanel;
renderSidePanel = function () {
  sideBeforeMerge();
  if (activeTab !== "details" || role !== "Admin") return;
  const groups = duplicateGroups(state.persons);
  if (!groups.length) return;
  const box = document.getElementById("tabContent");
  box.insertAdjacentHTML("afterbegin", `<div class="card-box"><strong>Doppelt eingetragen:</strong><br>${
    groups.map(g => `${escapeHtml(g[0].name)} (${g.length}×)`).join("<br>")}<br><button id="btnMerge" class="btn btn-primary" type="button">Doppelte zusammenführen</button></div>`);
  document.getElementById("btnMerge").addEventListener("click", mergeDuplicates);
};
// Vor neuen Doppelten warnen
document.getElementById("personForm").addEventListener("submit", e => {
  const f = e.target;
  if (editingId) return;
  const fresh = { name: f.name.value, birthYear: Number(f.birthYear.value || f.birthDate.value.slice(0, 4)) || null };
  const found = state.persons.find(p => dupName(p) === dupName(fresh) && sameYear(p, fresh));
  if (found && !confirm(`${found.name} gibt es schon. Trotzdem neu anlegen?`)) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
render();

const sideBeforeSiblings = renderSidePanel;
renderSidePanel = function () {
  sideBeforeSiblings();
  const p = state.persons.find(x => x.id === selectedId);
  if (activeTab !== "details" || !p) return;
  const siblings = state.persons.filter(x => x.id !== p.id &&
    ((p.fatherId && x.fatherId === p.fatherId) || (p.motherId && x.motherId === p.motherId)));
  const card = [...document.querySelectorAll("#tabContent .card-box")].find(c => c.querySelector("h3"));
  card?.insertAdjacentHTML("beforeend", `<p><strong>Geschwister:</strong> ${siblings.map(s =>
    `<button class="btn" type="button" data-go="${escapeHtml(s.id)}">${escapeHtml(displayName(s))}</button>`).join(" ") || "—"}</p>`);
};
render();

// ---------- Verwandtschaft bezogen auf die ausgewählte Person ----------
const parentsOf = p => state.persons.filter(x => x.id === p.fatherId || x.id === p.motherId);
const childrenOf = p => state.persons.filter(x => x.fatherId === p.id || x.motherId === p.id);
function siblingsOf(p) {
  const found = new Set([p]);
  for (const a of found) state.persons.forEach(x => {
    if (a.siblingId === x.id || x.siblingId === a.id) found.add(x);
  });
  state.persons.forEach(x => {
    if ((p.fatherId && x.fatherId === p.fatherId) || (p.motherId && x.motherId === p.motherId)) found.add(x);
  });
  found.delete(p);
  return [...found];
}
function relation(q, p) {
  if (q === p) return "";
  const g = q.gender || (state.persons.some(x => x.fatherId === q.id) ? "m" : state.persons.some(x => x.motherId === q.id) ? "f" : "");
  const word = (m, f, n) => g === "m" ? m : g === "f" ? f : n;
  const parents = parentsOf(p), uncles = parents.flatMap(siblingsOf), siblings = siblingsOf(p);
  if (q.id === p.fatherId) return "Vater";
  if (q.id === p.motherId) return "Mutter";
  if (childrenOf(p).includes(q)) return word("Sohn", "Tochter", "Kind");
  if (q.id === p.spouseId || q.spouseId === p.id) return "Partner/in";
  if (siblings.includes(q)) return word("Bruder", "Schwester", "Bruder/Schwester");
  if (parents.flatMap(parentsOf).includes(q)) return word("Großvater", "Großmutter", "Großelternteil");
  if (childrenOf(p).flatMap(childrenOf).includes(q)) return word("Enkel", "Enkelin", "Enkelkind");
  if (uncles.some(u => u === q || u.spouseId === q.id || q.spouseId === u.id)) return word("Onkel", "Tante", "Onkel/Tante");
  if (siblings.flatMap(childrenOf).includes(q)) return word("Neffe", "Nichte", "Neffe/Nichte");
  if (uncles.flatMap(childrenOf).includes(q)) return word("Cousin", "Cousine", "Cousin/Cousine");
  return "";
}
const renderBeforeLabels = render;
render = function () {
  renderBeforeLabels();
  const selected = state.persons.find(x => x.id === selectedId);
  const cards = document.querySelectorAll(".person-card");
  const list = filteredPersons();
  cards.forEach((card, i) => {
    const label = selected && list[i] ? relation(list[i], selected) : "";
    if (label) card.insertAdjacentHTML("beforeend",
      `<div style="clear:both;font-weight:700;color:#2f5d46">${typeof tr === "function" ? tr(label) : label}</div>`);
  });
};
// Eltern, die nicht älter als das Kind sind: mit einem Tipp zu Geschwistern machen
const wrongParents = () => state.persons.flatMap(kid => ["fatherId", "motherId"].map(key => {
  const par = state.persons.find(x => x.id === kid[key]);
  return par?.birthYear && kid.birthYear && par.birthYear > kid.birthYear - 12 ? { kid, par, key } : null;
}).filter(Boolean));
const sideBeforeAge = renderSidePanel;
renderSidePanel = function () {
  sideBeforeAge();
  if (activeTab !== "details" || role !== "Admin") return;
  const box = document.getElementById("tabContent");
  wrongParents().forEach(({ kid, par, key }) => {
    box.insertAdjacentHTML("afterbegin", `<div class="card-box"><strong>${escapeHtml(par.name)}</strong> (${par.birthYear}) ist als Elternteil von <strong>${escapeHtml(kid.name)}</strong> (${kid.birthYear}) eingetragen.<br><button class="btn btn-primary" type="button">Sie sind Geschwister</button></div>`);
    box.firstElementChild.querySelector("button").addEventListener("click", () => run(async () => {
      kid[key] = null;
      par.siblingId = kid.id;
      for (const p of [kid, par]) check(await db.from("persons").update({ data: p }).eq("id", p.id));
    }));
  });
};
document.querySelectorAll(".langSelect").forEach(s => s.addEventListener("change", () => setTimeout(render)));
render();

// ---------- Beschriftung direkt an den Linien ----------
const renderBeforeLines = render;
render = function () {
  renderBeforeLines();
  const svg = document.querySelector(".edges-svg");
  const list = filteredPersons();
  const cards = document.querySelectorAll(".person-card");
  const at = new Map(list.map((p, i) => [p.id, cards[i]]).filter(([, c]) => c));
  const add = (tag, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (text) el.textContent = typeof tr === "function" ? tr(text) : text;
    svg.appendChild(el);
  };
  const label = (x, y, text) => add("text", { x, y, "text-anchor": "middle", "font-size": 14, "font-weight": 700,
    fill: "#2f5d46", stroke: "#f3f2ec", "stroke-width": 5, "paint-order": "stroke" }, text);
  const gender = p => p.gender || (state.persons.some(x => x.fatherId === p.id) ? "m" : state.persons.some(x => x.motherId === p.id) ? "f" : "");
  const done = new Set();
  list.forEach(p => {
    const c = at.get(p.id);
    if (!c) return;
    const x = c.offsetLeft + c.offsetWidth / 2, y = c.offsetTop;
    // Kind
    if (at.has(p.fatherId) || at.has(p.motherId))
      label(x, y - 8, { m: "Sohn", f: "Tochter" }[gender(p)] || "Kind");
    // Partner
    const partner = at.get(p.spouseId);
    const pair = [p.id, p.spouseId].sort().join("|");
    if (partner && !done.has(pair)) {
      done.add(pair);
      label((x + partner.offsetLeft + partner.offsetWidth / 2) / 2, y + 30, "Partner");
    }
    // Geschwister
    if (done.has(p.id)) return;
    const group = [p, ...siblingsOf(p)].filter(s => at.has(s.id));
    group.forEach(s => done.add(s.id));
    if (group.length < 2) return;
    const word = group.every(s => gender(s) === "m") ? "Brüder" : group.every(s => gender(s) === "f") ? "Schwestern" : "Geschwister";
    if (group.some(s => at.has(s.fatherId) || at.has(s.motherId))) return;
    const xs = group.map(s => at.get(s.id).offsetLeft + at.get(s.id).offsetWidth / 2);
    const top = Math.min(...group.map(s => at.get(s.id).offsetTop)) - 24;
    const line = (x1, y1, x2, y2) => add("line", { x1, y1, x2, y2, stroke: "#c0392b", "stroke-width": 3 });
    line(Math.min(...xs), top, Math.max(...xs), top);
    group.forEach((s, i) => line(xs[i], top, xs[i], at.get(s.id).offsetTop));
    label((Math.min(...xs) + Math.max(...xs)) / 2, top - 8, word);
  });
};
render();

// ---------- "Das bin ich": Konto mit Person verbinden ----------
var myRow = null, suggested = false;
const words = s => (s || "").toLowerCase().replace(/\(.*?\)/g, "").split(/\s+/).filter(Boolean);
const claim = id => run(async () => {
  check(await db.rpc("claim_person", { pid: id }));
  if (role === "Admin") check(await db.from("members").update({ person_id: id, claim_id: null }).eq("user_id", me.id));
});
const sideBeforeClaim = renderSidePanel;
renderSidePanel = function () {
  sideBeforeClaim();
  const box = document.getElementById("tabContent");
  if (activeTab === "members" && role === "Admin") {
    members.filter(m => m.claim_id).forEach(m => {
      const p = state.persons.find(x => x.id === m.claim_id);
      if (!p) return;
      box.insertAdjacentHTML("afterbegin", `<div class="card-box"><strong>${escapeHtml(m.name)}</strong> (${escapeHtml(m.email)}) sagt: „Ich bin ${escapeHtml(p.name)}“<br><button class="btn btn-primary" type="button">Bestätigen</button> <button class="btn" type="button">Ablehnen</button></div>`);
      const [yes, no] = box.firstElementChild.querySelectorAll("button");
      const set = values => run(async () => check(await db.from("members").update(values).eq("user_id", m.user_id)));
      yes.addEventListener("click", () => set({ person_id: m.claim_id, claim_id: null }));
      no.addEventListener("click", () => set({ claim_id: null }));
    });
  }
  const p = state.persons.find(x => x.id === selectedId);
  if (activeTab !== "details" || !myRow || !p) return;
  const linked = state.persons.some(x => x.id === myRow.person_id);
  if (linked && myRow.person_id !== p.id) return;
  const html = linked ? `<strong>Das bist du.</strong><br><button class="btn btn-primary" type="button">Mein Profil bearbeiten</button>`
    : myRow.claim_id === p.id ? `<strong>Wartet auf Bestätigung durch den Administrator.</strong>`
    : `Bist du ${escapeHtml(p.name)}?<br><button class="btn btn-primary" type="button">Das bin ich</button>`;
  box.insertAdjacentHTML("afterbegin", `<div class="card-box">${html}</div>`);
  box.firstElementChild.querySelector("button")?.addEventListener("click", () => linked ? openPersonDialog(p) : claim(p.id));
};
// Nach der Anmeldung die eigene Karte suchen und anzeigen
const reloadBase = reload;
reload = async function () {
  await reloadBase();
  if (suggested || !myRow) return;
  suggested = true;
  const mine = words(myRow.name);
  const hit = state.persons.find(x => x.id === myRow.person_id) ||
    state.persons.find(x => mine.length > 1 && mine.every(w => words(x.name).includes(w)));
  if (hit) { selectedId = hit.id; activeTab = "details"; render(); }
};

// ---------- Geburtsort, Wohnort, Kommentare ----------
const openBeforePlaces = openPersonDialog;
openPersonDialog = function (p = null) {
  openBeforePlaces(p);
  const f = document.getElementById("personForm");
  f.birthPlace.value = p?.birthPlace || "";
  f.residence.value = p?.residence || "";
};
const sideBeforeComments = renderSidePanel;
renderSidePanel = function () {
  sideBeforeComments();
  const p = state.persons.find(x => x.id === selectedId);
  if (activeTab !== "details" || !p || !db || !me) return;
  const box = document.getElementById("tabContent");
  const card = [...box.querySelectorAll(".card-box")].find(c => c.querySelector("h3"));
  if (!(privacyMode && p.living)) card?.insertAdjacentHTML("beforeend",
    `<p><strong>Geburtsort:</strong> <span class="nt">${escapeHtml(p.birthPlace || "—")}</span></p>
     <p><strong>Wohnort:</strong> <span class="nt">${escapeHtml(p.residence || "—")}</span></p>`);
  box.insertAdjacentHTML("beforeend", `<div class="card-box" id="comments"><strong>Kommentare</strong>
    ${p.birthDate ? "" : "<p>Geburtsdatum unbekannt? Schreib hier, was du darüber weißt.</p>"}
    <div id="commentList" class="nt"></div>
    <textarea id="commentText" rows="3" maxlength="1000" style="width:100%;box-sizing:border-box;margin:8px 0;"></textarea>
    <button id="commentSend" class="btn btn-primary" type="button">Kommentar speichern</button></div>`);
  const list = document.getElementById("commentList");
  const show = async () => {
    const { data, error } = await db.from("comments").select("*").eq("person_id", p.id).order("created_at");
    if (error) { list.textContent = "Kommentare sind noch nicht eingerichtet (SQL für v021)."; return; }
    list.innerHTML = data.map(c => `<p><strong>${escapeHtml(c.author || "")}</strong> · ${c.created_at ? new Date(c.created_at).toLocaleDateString("de-AT") : ""}<br>${escapeHtml(c.body)}
      ${role === "Admin" || c.user_id === me.id ? `<br><button class="btn btn-sm" type="button" data-del="${escapeHtml(c.id)}">Löschen</button>` : ""}</p>`).join("");
    list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm("Kommentar löschen?")) return;
      const { error } = await db.from("comments").delete().eq("id", b.dataset.del);
      if (error) alert(error.message); else show();
    }));
  };
  document.getElementById("commentSend").addEventListener("click", async e => {
    const field = document.getElementById("commentText"), body = field.value.trim();
    if (!body) return;
    e.target.disabled = true;
    const { error } = await db.from("comments").insert({ person_id: p.id, body });
    e.target.disabled = false;
    if (error) alert("Nicht gespeichert: " + error.message);
    else { field.value = ""; show(); }
  });
  show();
};
render();

// ---------- Mehrere Partner und Halbgeschwister ----------
const partnersOf = p => state.persons.filter(x => x.id !== p.id && (x.id === p.spouseId || x.spouseId === p.id ||
  state.persons.some(k => (k.fatherId === p.id && k.motherId === x.id) || (k.motherId === p.id && k.fatherId === x.id))));
const isHalf = (a, b) => a.fatherId && a.motherId && b.fatherId && b.motherId &&
  (a.fatherId === b.fatherId) !== (a.motherId === b.motherId);
const relationBase = relation;
relation = function (q, p) {
  if (q !== p && isHalf(q, p)) return q.gender === "m" ? "Halbbruder" : q.gender === "f" ? "Halbschwester" : "Halbgeschwister";
  return relationBase(q, p) || (partnersOf(p).includes(q) ? "Partner/in" : "");
};
const sideBeforeHalf = renderSidePanel;
renderSidePanel = function () {
  sideBeforeHalf();
  const p = state.persons.find(x => x.id === selectedId);
  if (activeTab !== "details" || !p) return;
  const card = [...document.querySelectorAll("#tabContent .card-box")].find(c => c.querySelector("h3"));
  const go = (x, extra = "") => `<button class="btn" type="button" data-go="${escapeHtml(x.id)}">${escapeHtml(displayName(x))}${extra}</button>`;
  const partners = partnersOf(p);
  if (partners.length > 1) card?.insertAdjacentHTML("beforeend", `<p><strong>Alle Partner:</strong> ${partners.map(x => go(x)).join(" ")}</p>`);
  const half = siblingsOf(p).filter(x => isHalf(x, p));
  if (half.length) card?.insertAdjacentHTML("beforeend", `<p><strong>Davon Halbgeschwister:</strong> ${half.map(x => go(x)).join(" ")}</p>`);
  const bar = document.querySelector("#tabContent .relatives");
  if (partners.length > 1) partners.forEach(x => {
    bar?.insertAdjacentHTML("beforeend", `<button class="btn" type="button">+ Kind mit ${escapeHtml(x.name)}</button>`);
    bar?.lastElementChild.addEventListener("click", () => {
      const female = p.gender === "f" || state.persons.some(k => k.motherId === p.id);
      addRelative(p, female ? "childOfMother" : "childOfFather");
      document.getElementById("personForm")[female ? "fatherId" : "motherId"].value = x.id;
    });
  });
};
// ---------- Sterbejahr nur nach eigenem Knopfdruck ----------
const deathInput = document.querySelector('#personForm [name="deathYear"]');
const deathLabel = deathInput.closest("label");
deathLabel.insertAdjacentHTML("beforebegin", '<button id="btnDeath" class="btn" type="button"></button>');
const deathButton = document.getElementById("btnDeath");
function showDeath(on) {
  deathLabel.hidden = !on;
  deathButton.textContent = on ? "Todesjahr entfernen" : "+ Todesjahr eintragen";
  if (!on) deathInput.value = "";
}
deathButton.addEventListener("click", () => showDeath(deathLabel.hidden));
deathInput.addEventListener("input", () => { if (deathInput.value) document.querySelector('#personForm [name="living"]').checked = false; });
const openBeforeDeath = openPersonDialog;
openPersonDialog = function (p = null) {
  openBeforeDeath(p);
  showDeath(Boolean(p?.deathYear));
};
render();
