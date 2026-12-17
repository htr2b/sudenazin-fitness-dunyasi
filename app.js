const $ = (id) => document.getElementById(id);
const icon = (name, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
document
  .querySelectorAll("[data-i]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.i)));
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const key = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const date = (s) => new Date(s + "T12:00:00");
const shift = (s, n) => {
  let d = date(s);
  d.setDate(d.getDate() + n);
  return key(d);
};
const fmt = (s, opt) => date(s).toLocaleDateString("tr-TR", opt);
const day = (s) => fmt(s, { weekday: "long" });
const short = (s) => fmt(s, { day: "numeric", month: "long" });
const full = (s) => fmt(s, { day: "numeric", month: "long", year: "numeric" });
let today = key(new Date()),
  selected = today,
  page = "agenda",
  timer;
let db = { days: {}, measure: {} },
  storage = true;
function notify(msg) {
  $("toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 3000);
}
function isFitness(d) {
  return typeof d.fitness === "boolean"
    ? d.fitness
    : d.parts.length > 0 || d.moves.length > 0;
}
function membership() {
  let m = db.member,
    count = 0,
    left = "—",
    days = "—";
  if (m) {
    count = Object.keys(db.days).filter(
      (k) => k >= m.start && k <= m.end && k <= today && isFitness(db.days[k]),
    ).length;
    days = Math.max(0, Math.round((date(m.end) - date(today)) / 86400000));
    left = today > m.end || today < m.start ? 0 : Math.max(0, m.total - count);
  }
  $("member").innerHTML =
    `<span class="row">${icon("ticket")} Üyeliğim <i class="edit">${icon("pencil", 15)}</i></span>
 <span class="numbers"><span><b>${left}</b>Kalan giriş</span><i>/</i><span><b>${days}</b>Kalan gün</span></span>
 <span class="bottom">${icon("calendar-clock", 16)} ${m ? (today < m.start ? "Başlangıç " + full(m.start) : today > m.end ? "Üyelik sona erdi" : "Bitiş " + full(m.end)) : "Üyelik bilgilerini gir " + icon("arrow-right", 16)}</span>`;
}
function openForm(title, html, submit) {
  let modal = $("modal");
  modal.innerHTML = `<form><div class="row"><h2>${title}</h2><button class="end" type="button" aria-label="Kapat">${icon("x")}</button></div>${html}<button class="primary">Kaydet</button></form>`;
  modal.querySelector(".end").onclick = () => modal.close();
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (submit(Object.fromEntries(new FormData(e.target))) === false) return;
    modal.close();
    save();
    render();
    if (storage) notify("Bilgiler güncellendi");
  };
  modal.showModal();
}
$("member").onclick = () => {
  let m = db.member;
  openForm(
    "Üyelik bilgileri",
    `<p>Yalnızca “Fitness yaptım” işaretli günlerde bir giriş düşer. Aynı gün kardiyo da yaparsan ek giriş düşmez. Bitiş günü sayaç 0 gün gösterir.</p>
 <label>Toplam giriş hakkı<input type="number" name="total" required min="0" max="9999" placeholder="Örn. 24" value="${m?.total ?? ""}"></label>
 <label>Başlangıç tarihi<input type="date" required name="start" value="${m?.start || today}"></label>
 <label>Bitiş tarihi<input type="date" required name="end" value="${m?.end || ""}"></label><small id="warning"></small>`,
    (v) => {
      if (v.start > v.end) {
        $("warning").textContent = "Bitiş tarihi başlangıçtan önce olamaz.";
        return false;
      }
      db.member = v;
    },
  );
};
const parts = {
  Bacak: "M7 3 6 9l2 5-1 6 3 1 2-8 1-6m3-4 1 6-2 5 1 6-3 1-2-7M7 7q5 3 10 0",
  Kalça:
    "M7 3Q7 6 5 9T5 17l1 4M17 3q0 3 2 6t0 8l-1 4M6 7q6 2 12 0M4 14q4 5 8 0 4 5 8 0M12 11v10",
  Karın:
    "M5 3q3 7 1 13l1 5m12-18q-3 7-1 13l-1 5M6 5l6 2 6-2M12 7v10M8 10l4 1 4-1M8 14l4 1 4-1M7 17l5 4 5-4",
  Sırt: "M9 3 8 5 4 6Q1 7 2 14l3 1 2-4 1 10h8l1-10 2 4 3-1q1-7-2-8l-4-1-1-2M6 6l6 5 6-5M12 11v7M7 11l5 5 5-5",
  Göğüs:
    "M9 3 8 5 4 6 2 10v6l3-1 2-6v11m8-17 1 2 4 1 2 4v6l-3-1-2-6v11M7 12q2 2 5 0 3 2 5 0M12 12V8M7 7l5 1 5-1",
  Kol: "",
  Omuz: "M9 3 8 5 4 6Q1 7 2 13h4l1-3v10m8-17 1 2 4 1q3 1 2 7h-4l-1-3v10M8 5 6 9 2 11m14-6 2 4 4 2M9 8h6",
  "Tüm vücut": "person-standing",
};
const cardio = {
  Yüzme: "waves",
  "Açık hava": "trees",
  "Salon kardiyo": "dumbbell",
};
const machines = ["Yürüme bandı", "Koşu", "Bisiklet", "Eliptik"];
const blank = () => ({
  parts: [],
  moves: [],
  cardio: [],
  machines: [],
  cardioNote: "",
  enabled: false,
});
function week() {
  let start = shift(selected, -((date(selected).getDay() + 6) % 7)),
    end = shift(start, 6);
  let range =
    (start.slice(0, 7) === end.slice(0, 7)
      ? date(start).getDate()
      : short(start)) +
    " – " +
    full(end);
  return `<section class="card"><div class="row"><i class="tile">${icon("calendar-days", 23)}</i><h2>Haftalık Ajanda</h2><button id="now" class="end">Bugün</button></div>
 <div class="row range"><button id="prev" aria-label="Önceki hafta">${icon("chevron-left")}</button>${range}<button id="next" aria-label="Sonraki hafta">${icon("chevron-right")}</button></div>
 ${Array.from({ length: 7 }, (_, i) => {
   let k = shift(start, i),
     d = db.days[k];
   return `<div class="day ${selected === k ? "selected" : ""} ${d ? "done" : ""}">
 <button data-day="${k}"><strong>${k.slice(-2)}</strong>${day(k)}${today === k ? "<small>Bugün</small>" : ""}</button>
 <label title="${k > today ? "Gelecek günler işaretlenemez" : "Spora gittim"}"><input type="checkbox" aria-label="${short(k)} spora gittim" data-check="${k}" ${d ? "checked" : ""} ${k > today ? "disabled" : ""}><i>${icon("check", 16)}</i></label></div>`;
 }).join("")}</section>`;
}
function options(group, list, d) {
  return list
    .map((name) => {
      let path = parts[name],
        img =
          group === "parts"
            ? !path
              ? icon("biceps-flexed", 25)
              : path === "person-standing"
                ? icon(path, 25)
                : `<svg width="27" height="27" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
            : cardio[name]
              ? icon(cardio[name])
              : "";
      return `<button data-group="${group}" aria-pressed="${d[group].includes(name)}">${img}${name}</button>`;
    })
    .join("");
}
function details() {
  let d = db.days[selected] || blank();
  return `<section class="card detail"><div class="row"><i class="tile orange">${icon("dumbbell", 23)}</i><h2>Antrenmanım</h2><span class="end stamp">${short(selected)}, ${day(selected)}</span></div>
 ${selected > today ? "<p>Bu gün geldiğinde antrenmanını kaydedebilirsin.</p>" : ""}
 <fieldset ${selected > today ? "disabled" : ""}>
 <label class="fitness"><input id="fitness" type="checkbox" ${isFitness(d) ? "checked" : ""}>Fitness yaptım</label>
 <p class="note">${isFitness(d) ? "Bu gün 1 fitness girişi sayılır." : "Sadece kardiyo yaparsan giriş hakkın azalmaz."}</p>
 <h3>Hangi bölgeleri çalıştın?</h3>
 <div class="grid parts">${options("parts", Object.keys(parts), d)}</div>
 <h3>Fitness egzersizi ekle</h3>
 <form id="add" class="row"><input aria-label="Egzersiz" maxlength="90" id="move" placeholder="Örn. Hip thrust, squat..." required><button class="primary" aria-label="Ekle">${icon("plus", 24)}</button></form>
 <div class="tags">${d.moves.map((s, i) => `<button data-remove="${i}">${esc(s)} ${icon("x", 15)}</button>`).join("")}</div>
 <button class="row" id="switch" role="switch" aria-checked="${d.enabled}">${icon("heart-pulse", 25)} Kardiyo<i class="end"></i></button>
 ${d.enabled ? `<div class="grid">${options("cardio", Object.keys(cardio), d)}</div>${d.cardio.includes("Salon kardiyo") ? `<h3>Salon kardiyo türü</h3><div class="grid parts">${options("machines", machines, d)}</div>` : ""}` : ""}
 ${
   d.enabled
     ? `<h3><label for="cardioNote">Kardiyo açıklaması</label></h3>
 <textarea id="cardioNote" rows="3" placeholder="Örn. 20 dakika yürüyüş, 10 dakika bisiklet">${esc(d.cardioNote ?? "")}</textarea>`
     : ""
 }
 </fieldset>
 ${selected > today ? "" : `<p class="note">${db.days[selected] ? icon("circle-check", 17) + " Antrenman işaretlendi" : icon("info", 17) + " Seçim yaptığında gün otomatik işaretlenir."}</p>`}</section>`;
}
const fields = ["Kilo", "Bel", "Kalça", "Göğüs", "Kol", "Bacak", "Omuz"];
const unit = (f) => (f === "Kilo" ? "kg" : "cm");
let metric = "Kilo";
function measure(k) {
  let item = db.measure[k] || {};
  openForm(
    item === db.measure[k] ? "Ölçümü düzenle" : "Ölçüm ekle",
    `<label>Tarih<input type="date" name="date" value="${k}" max="${today}" required ${db.measure[k] ? "readonly" : ""}></label><p>Yalnızca takip etmek istediğin alanları doldur.</p>
 <div class="fields">${fields.map((f) => `<label>${f} (${unit(f)})<input type="number" min="0.01" max="999" step="0.01" name="${f}" value="${item[f] || ""}" placeholder="—"></label>`).join("")}</div><small id="warning"></small>`,
    (v) => {
      let id = v.date;
      delete v.date;
      if (!Object.values(v).some(Boolean)) {
        $("warning").textContent = "En az bir ölçüm gir.";
        return false;
      }
      if (db.measure[id] && db.measure[id] !== item) {
        $("warning").textContent =
          "Bu tarihte kayıt var. Geçmişten düzenleyebilirsin.";
        return false;
      }
      db.measure[id] = v;
    },
  );
}
const val = (n) => Number(n).toLocaleString("tr-TR");
function progress() {
  let dates = Object.keys(db.measure).sort(),
    keys = dates.filter((k) => db.measure[k][metric]);
  let a = keys.map((k) => Number(db.measure[k][metric])),
    lo = Math.min(...a),
    hi = Math.max(...a);
  const points = a.map((n, i) => [
    a.length === 1
      ? 250
      : 12 +
        (476 * (date(keys[i]) - date(keys[0]))) /
          (date(keys.at(-1)) - date(keys[0])),
    hi === lo ? 85 : 150 - (130 * (n - lo)) / (hi - lo),
  ]);
  return `<section class="card"><div class="row"><i class="tile">${icon("chart-no-axes-combined")}</i><h2>Gelişimim</h2><button id="new" class="primary end">${icon("plus", 17)} Ölçüm ekle</button></div>
 <div class="tags">${fields.map((f) => `<button data-field="${f}" aria-pressed="${metric === f}">${f}</button>`).join("")}</div>
 ${
   a.length
     ? `<h2>${val(a.at(-1))} ${unit(metric)}</h2><p>Son ölçüm · ${full(keys.at(-1))}</p>
 ${
   a.length > 1
     ? `<svg viewBox="0 0 500 170" width="100%"><path d="M0 20H500M0 85H500M0 150H500" stroke="#eeeaf6"/><polyline points="${points.join(" ")}" fill="none" stroke="#8445e9" stroke-width="3"/>${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="#ff742b"><title>${full(keys[i])} · ${val(a[i])} ${unit(metric)}</title></circle>`).join("")}</svg>
 <div class="row range">${short(keys[0])}<span>${short(keys.at(-1))}</span></div>`
     : "<p>Grafik için farklı bir güne de ölçüm ekle.</p>"
 }`
     : "<p>Henüz " + metric.toLocaleLowerCase("tr") + " ölçümün yok.</p>"
 }</section>
 <section class="card"><div class="row"><i class="tile orange">${icon("ruler")}</i><h2>Ölçüm geçmişi</h2></div>${
   dates
     .reverse()
     .map(
       (k) =>
         `<div class="history row"><div><b>${full(k)}</b><p>${fields
           .filter((f) => db.measure[k][f])
           .map((f) => f + " " + val(db.measure[k][f]) + " " + unit(f))
           .join(
             " · ",
           )}</p></div><button class="end" aria-label="Düzenle" data-edit="${k}">${icon("pencil", 18)}</button><button aria-label="Sil" data-delete="${k}">${icon("trash-2", 18)}</button></div>`,
     )
     .join("") || "<p>Eklediğin kilo ve vücut ölçüleri burada görünecek.</p>"
 }</section>`;
}
function render() {
  $("today").innerHTML = icon("sun", 19) + full(today) + ", " + day(today);
  membership();
  ["agenda", "stats"].forEach((id) =>
    $(id).classList.toggle("active", page === id),
  );
  $("content").innerHTML = page === "agenda" ? week() + details() : progress();
}
function editDay(fn, clear = false) {
  const draft = $("move").value;
  let d = (db.days[selected] ??= blank());
  const hadDetails = d.parts.length > 0 || d.moves.length > 0;
  fn(d);
  const hasDetails = d.parts.length > 0 || d.moves.length > 0;
  if (hadDetails !== hasDetails) delete d.fitness;
  save();
  render();
  if (!clear) $("move").value = draft;
}
$("content").onclick = (e) => {
  let b = e.target.closest("button");
  if (!b || b.disabled) return;
  let { day, group, remove, field, edit, delete: del } = b.dataset;
  if (day) selected = day;
  if (b.id === "now") selected = today;
  if (["next", "prev"].includes(b.id))
    selected = shift(selected, b.id === "next" ? 7 : -7);
  if (group)
    return editDay((d) => {
      let name = b.textContent;
      d[group] = d[group].includes(name)
        ? d[group].filter((s) => s !== name)
        : [...d[group], name];
      if (!d.cardio.includes("Salon kardiyo")) d.machines = [];
    });
  if (b.id === "switch") {
    if (
      db.days[selected]?.cardio.length &&
      !confirm("Kardiyo seçimleri silinsin mi?")
    )
      return;
    return editDay((d) => {
      d.enabled = !d.enabled;
      d.cardio = [];
      d.machines = [];
    });
  }
  if (remove !== undefined) return editDay((d) => d.moves.splice(+remove, 1));
  if (field) metric = field;
  if (edit || b.id === "new") return measure(edit || today);
  if (del && confirm(full(del) + " tarihli ölçüm silinsin mi?")) {
    delete db.measure[del];
    save();
  }
  if (b.closest("#add")) return;
  render();
  if (day && matchMedia("(max-width:760px)").matches)
    document.querySelector(".detail").scrollIntoView({ behavior: "smooth" });
};
$("content").oninput = (e) => {
  if (e.target.id !== "cardioNote") return;
  db.days[selected].cardioNote = e.target.value;
  save();
};
$("content").onchange = (e) => {
  if (e.target.id === "fitness") {
    return editDay((d) => {
      d.fitness = e.target.checked;
      if (d.fitness === (d.parts.length > 0 || d.moves.length > 0)) delete d.fitness;
    });
  }
  let k = e.target.dataset.check;
  if (!k) return;
  let d = db.days[k];
  if (
    d &&
    (d.fitness || d.parts.length || d.moves.length || d.enabled || d.cardioNote) &&
    !confirm("Bu günün antrenman detayları da silinsin mi?")
  ) {
    e.target.checked = true;
    return;
  }
  selected = k;
  if (d) delete db.days[k];
  else db.days[k] = blank();
  save();
  render();
  if (!d && matchMedia("(max-width:760px)").matches)
    document.querySelector(".detail").scrollIntoView({ behavior: "smooth" });
};
$("content").onsubmit = (e) => {
  e.preventDefault();
  let value = $("move").value.trim();
  if (value) {
    editDay((d) => d.moves.push(value), true);
    $("move").focus();
  }
};
$("logo").onclick = $("agenda").onclick = () => {
  page = "agenda";
  selected = today;
  render();
};
$("stats").onclick = () => {
  page = "stats";
  render();
};
setInterval(() => {
  let now = key(new Date());
  if (today !== now) {
    if (selected === today) selected = now;
    today = now;
    render();
  }
}, 30000);
startStorage();
