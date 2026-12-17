// Only public client keys belong here. Access is governed by row-level policies.
const endpoint = "https://oowyseraevyqatenpcxw.supabase.co";
const publicKey = "sb_publishable_A0Fm6lCNeLgE6FZaSRHjSA_VyPbO42a";
const gateway =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9vd3lzZXJhZXZ5cWF0ZW5wY3h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTg2ODIsImV4cCI6MjExMzA5NDY4Mn0.tEUi3k4y1XyX8ZjHVGV_-qbB4AavWJTMRic-vEN4eUU";
const client = supabase.createClient(endpoint, publicKey, {
  auth: {
    persistSession: true,
    detectSessionInUrl: false,
    storageKey: "sudenaz-account-v1",
  },
});
let owner,
  revision = 0,
  dirty = false,
  busy = false,
  conflict = false,
  retry,
  registering = false,
  pendingRaw = null;
const legacyKey = "fitgunluk-v1";
const pendingKey = () => "fitness-pending-" + owner;
const readLocal = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const legacyAvailable = () =>
  !readLocal("fitness-legacy-owner") ||
  readLocal("fitness-legacy-owner") === owner;
function claimLegacy() {
  try {
    localStorage.setItem("fitness-legacy-owner", owner);
  } catch {}
}
function statusText(text) {
  $("status").textContent = text;
}
function loginView(show) {
  document.querySelector("header").hidden = show;
  document.querySelector("main").hidden = show;
  $("login").hidden = !show;
}
async function startStorage() {
  loginView(true);
  $("enter").disabled = true;
  $("mode").onclick = () => {
    registering = !registering;
    $("credentials").elements.password.autocomplete = registering
      ? "new-password"
      : "current-password";
    $("enter").textContent = registering ? "Hesap oluştur" : "Giriş yap";
    $("mode").textContent = registering
      ? "Hesabım var, giriş yap"
      : "Yeni hesap oluştur";
    $("hint").textContent = registering
      ? "Kullanıcı adında İngilizce harf, rakam ve alt çizgi kullan. Şifren en az 10 karakter olmalı. Şifre sıfırlama yok, bilgilerini güvenli bir yere kaydet."
      : "Bu cihazda oturumun açık kalır.";
    $("authError").textContent = "";
  };
  $("credentials").onsubmit = authenticate;
  $("backups").onclick = $("settings").onclick = backupPanel;
  try {
    const {
      data: { session },
    } = await client.auth.getSession();
    if (session) await loadAccount(session.user.id);
  } catch {
    $("authError").textContent =
      "Kayıtlar açılamadı. Bağlantını kontrol edip sayfayı yenile.";
  } finally {
    $("enter").disabled = false;
  }
}
async function authenticate(e) {
  e.preventDefault();
  const form = e.target;
  const username = form.elements.username.value.trim().toLowerCase();
  const password = form.elements.password.value;
  if (
    !/^[a-z0-9_]{3,32}$/.test(username) ||
    new TextEncoder().encode(password).length > 72
  ) {
    $("authError").textContent =
      "Kullanıcı adında 3–32 İngilizce harf, rakam veya alt çizgi kullan. Şifre en fazla 72 bayt olabilir.";
    return;
  }
  $("enter").disabled = $("mode").disabled = true;
  $("authError").textContent = "";
  try {
    if (registering) {
      const response = await fetch(
        endpoint + "/functions/v1/fitness-register",
        {
          method: "POST",
          headers: {
            apikey: publicKey,
            Authorization: "Bearer " + gateway,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ username, password }),
        },
      );
      if (!response.ok) {
        $("authError").textContent =
          response.status === 409
            ? "Bu kullanıcı adı alınmış. Giriş yapmayı dene."
            : response.status === 429
              ? "Çok fazla deneme yapıldı. Bir saat sonra tekrar dene."
              : "Hesap oluşturulamadı. Kullanıcı adını ve şifreni kontrol et.";
        return;
      }
      registering = false;
      $("enter").textContent = "Giriş yap";
      $("mode").textContent = "Yeni hesap oluştur";
    }
    const { data, error } = await client.auth.signInWithPassword({
      email: username + "@fitness.invalid",
      password,
    });
    if (error) {
      $("authError").textContent =
        error.status === 400
          ? "Kullanıcı adı veya şifre yanlış."
          : "Giriş yapılamadı. Biraz sonra tekrar dene.";
      return;
    }
    form.reset();
    await loadAccount(data.user.id);
  } catch {
    $("authError").textContent =
      "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
  } finally {
    $("enter").disabled = $("mode").disabled = false;
  }
}
function validData(v) {
  const map = (o) => o && typeof o === "object" && !Array.isArray(o);
  const validDate = (k) =>
    typeof k === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(k) &&
    key(date(k)) === k;
  const dated = (o, test) =>
    map(o) &&
    Object.entries(o).every(([k, d]) => validDate(k) && map(d) && test(d));
  const number = (n) =>
    typeof n === "string" && n.trim() !== "" && Number.isFinite(+n);
  const m = v?.member;
  return (
    map(v) &&
    (!m ||
      (map(m) && validDate(m.start) && validDate(m.end) && number(m.total))) &&
    dated(
      v.days,
      (d) =>
        ["parts", "moves", "cardio", "machines"].every(
          (f) =>
            Array.isArray(d[f]) && d[f].every((s) => typeof s === "string"),
        ) &&
        typeof d.enabled === "boolean" &&
        (d.cardioNote === undefined || typeof d.cardioNote === "string"),
    ) &&
    dated(v.measure, (d) =>
      Object.entries(d).every(
        ([k, n]) => fields.includes(k) && (n === "" || number(n)),
      ),
    )
  );
}
async function fetchRecord(id) {
  const { data, error } = await client
    .from("fitness_records")
    .select("revision,payload")
    .eq("owner", id)
    .maybeSingle();
  if (error || (data && !validData(data.payload))) throw Error("read");
  return data || { revision: 0, payload: { days: {}, measure: {} } };
}
function mergeMissing(source) {
  const result = structuredClone(db);
  if (!result.member && source.member) result.member = source.member;
  for (const field of ["days", "measure"])
    for (const [k, v] of Object.entries(source[field]))
      if (!result[field][k]) result[field][k] = v;
  return result;
}
function importMissing(source, legacy = false) {
  if (!validData(source)) throw Error("invalid");
  const result = mergeMissing(source);
  if (JSON.stringify(result) === JSON.stringify(db)) {
    notify("Eklenecek yeni kayıt yok.");
    return;
  }
  if (
    !confirm(
      "Eksik günler, ölçümler ve üyelik bu hesaba eklensin mi? Aynı tarihli mevcut kayıtlar korunacak.",
    )
  )
    return;
  if (legacy) claimLegacy();
  db = result;
  save();
  render();
}
async function loadAccount(id) {
  const row = await fetchRecord(id);
  owner = id;
  revision = row.revision;
  db = row.payload;
  pendingRaw = readLocal(pendingKey());
  if (pendingRaw) {
    const local = JSON.parse(pendingRaw);
    if (!validData(local.payload)) throw Error("cache");
    if (local.revision === revision) {
      db = local.payload;
      dirty = true;
    } else if (JSON.stringify(local.payload) !== JSON.stringify(db)) {
      conflict = true;
      db = local.payload;
    }
  }
  loginView(false);
  render();
  if (conflict) showConflict();
  else if (dirty) sync();
  else statusText("Hesabın güncel");
  const old = readLocal(legacyKey);
  if (old && !conflict && !dirty && !readLocal("fitness-legacy-owner")) {
    try {
      const previous = JSON.parse(old);
      if (
        validData(previous) &&
        JSON.stringify(mergeMissing(previous)) !== JSON.stringify(db)
      ) {
        if (
          confirm(
            "Bu tarayıcıda eski fitness kayıtları bulundu. Sana aitse eksik kayıtları bu hesaba aktarmak ister misin? Mevcut tarihler korunacak.",
          )
        ) {
          claimLegacy();
          db = mergeMissing(previous);
          save();
          render();
        }
      }
    } catch {
      notify("Eski kayıtlar otomatik aktarılamadı.");
    }
  }
}
function showConflict() {
  conflict = true;
  statusText("Çakışma var. Yedekleme bölümünü aç.");
}
function save() {
  dirty = true;
  if (readLocal(pendingKey()) !== pendingRaw) {
    showConflict();
    return;
  }
  try {
    const raw = JSON.stringify({ revision, payload: db });
    localStorage.setItem(pendingKey(), raw);
    pendingRaw = raw;
    storage = true;
  } catch {
    storage = false;
  }
  if (conflict) return showConflict();
  statusText(
    storage ? "Hesaba kaydediliyor…" : "Cihazda yer yok. Hesaba gönderiliyor…",
  );
  clearTimeout(retry);
  retry = setTimeout(sync, 350);
}
async function sync() {
  if (busy || !dirty || conflict || !owner) return;
  busy = true;
  const payload = structuredClone(db),
    snapshot = pendingRaw;
  try {
    const table = client.from("fitness_records");
    const query = revision
      ? table
          .update({ payload, revision: revision + 1 })
          .eq("owner", owner)
          .eq("revision", revision)
      : table.insert({ owner, payload });
    const { data, error } = await query.select("revision").maybeSingle();
    if (error && error.code !== "23505") throw error;
    if (!data) return showConflict();
    revision = data.revision;
    if (pendingRaw !== readLocal(pendingKey())) return showConflict();
    if (
      snapshot !== pendingRaw ||
      JSON.stringify(payload) !== JSON.stringify(db)
    ) {
      save();
      return;
    }
    dirty = false;
    if (pendingRaw) {
      localStorage.removeItem(pendingKey());
      pendingRaw = null;
    }
    statusText("Hesaba kaydedildi");
  } catch {
    statusText(
      storage
        ? "Cihazda bekliyor. Yeniden denenecek."
        : "Kaydedilemedi. Yedek indir.",
    );
    clearTimeout(retry);
    retry = setTimeout(sync, 15000);
  } finally {
    busy = false;
  }
}
async function refresh() {
  if (!owner || busy || conflict || $("modal").open) return;
  if (dirty) return sync();
  const before = revision;
  try {
    const row = await fetchRecord(owner);
    if (!dirty && before === revision && row.revision > revision) {
      const draft = $("move")?.value;
      revision = row.revision;
      db = row.payload;
      render();
      if (draft && $("move")) $("move").value = draft;
      statusText("Hesabın güncel");
    }
  } catch {
    statusText("Bağlantı kontrol edilemiyor.");
  }
}
window.addEventListener("online", refresh);
window.addEventListener("focus", refresh);
document.addEventListener("visibilitychange", () =>
  document.hidden ? sync() : refresh(),
);
window.addEventListener("beforeunload", (e) => {
  if (dirty && (!storage || conflict)) {
    e.preventDefault();
    e.returnValue = "";
  }
});
client.auth.onAuthStateChange((event, session) => {
  if (
    owner &&
    (event === "SIGNED_OUT" || (session && session.user.id !== owner))
  )
    location.reload();
});
function downloadData(payload) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
  );
  a.download = "fitness-" + today + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function backupPanel() {
  const modal = $("modal");
  modal.innerHTML = `<div class="row"><h2>Hesap ve yedekleme</h2><button class="end" id="closePanel" aria-label="Kapat">${icon("x")}</button></div>
 <p>Yedek dosyası üyelik, antrenman ve ölçüm bilgilerini içerir. Dosyayı güvenli bir yerde sakla.</p>
 <button class="primary" id="download">Yedeği indir</button>
 ${conflict ? '<p>Başka bir kayıt sürümü bulundu. Önce görünen kayıtları indir. Hesaptaki sürümü açtıktan sonra dosyadan eksik günleri ekleyebilirsin.</p><button id="resolve">Hesaptaki sürümü aç</button>' : '<button id="import">Dosyadan eksik kayıtları ekle</button><input type="file" accept=".json,application/json" hidden id="file">'}
 ${readLocal(legacyKey) && legacyAvailable() && !conflict ? '<button id="migrate">Eski tarayıcı kayıtlarını aktar</button>' : ""}
 <button id="membershipSettings">Üyelik ayarları</button><button id="logout">Çıkış yap</button><p id="panelError" role="alert"></p>`;
  modal.showModal();
  $("closePanel").onclick = () => modal.close();
  $("download").onclick = () => downloadData(db);
  $("membershipSettings").onclick = () => {
    modal.close();
    $("member").click();
  };
  const warn = (msg) => ($("panelError").textContent = msg);
  $("logout").onclick = async () => {
    if (dirty || conflict || busy) {
      warn("Çıkış için önce bekleyen değişiklikleri kaydet.");
      return;
    }
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) warn("Çıkış yapılamadı. Bağlantını kontrol et.");
  };
  if (conflict) {
    $("resolve").onclick = async () => {
      if (
        !confirm(
          "Gönderilmemiş değişiklikler yerine hesaptaki kayıtlar açılsın mı?",
        )
      )
        return;
      try {
        const row = await fetchRecord(owner);
        if (readLocal(pendingKey()) === pendingRaw)
          localStorage.removeItem(pendingKey());
        pendingRaw = readLocal(pendingKey());
        dirty = false;
        conflict = false;
        db = row.payload;
        revision = row.revision;
        modal.close();
        render();
        statusText("Hesabın güncel");
      } catch {
        warn("Kayıtlara ulaşılamadı.");
      }
    };
    return;
  }
  const restore = (raw, legacy = false) => {
    try {
      const source = JSON.parse(raw);
      if (!validData(source)) throw Error();
      modal.close();
      importMissing(source, legacy);
    } catch {
      warn("Geçerli bir fitness yedeği seç.");
    }
  };
  if ($("migrate"))
    $("migrate").onclick = () => restore(readLocal(legacyKey), true);
  $("import").onclick = () => $("file").click();
  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (file) restore(await file.text());
  };
}
