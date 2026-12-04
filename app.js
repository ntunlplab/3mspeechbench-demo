(() => {
  const $ = (id) => document.getElementById(id);
  const selDs = $("sel-ds"), selLang = $("sel-lang"), selSpk = $("sel-spk");
  const view = $("view"), meta = $("meta"), about = $("about"), wrapSpk = $("wrap-spk");
  const board = $("board"), cite = $("cite");
  const PANELS = ["overview", "board", "about", "cite"];
  const overview = $("overview"), controls = $("controls");
  let index = null, current = null, tab = "overview";

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const dur = (s) => `${Math.round(s)} s`;
  const num = (m) => m.toFixed(m === 0 ? 2 : 3);
  const pretty = (s) => String(s).replace(/_/g, " ");
  // Asset paths can contain characters that must be percent-encoded.
  const url = (p) => esc(encodeURI(p));

  // Outbound links. An empty URL renders the button as "coming soon" instead of a dead link.
  const LINKS = [
    ["Paper", ""],
    ["Dataset", "https://huggingface.co/datasets/ntunlplab/3MSpeechBench-Lite"],
    ["Code", "https://github.com/ntunlplab/3mspeechbench"],
  ];
  // Data arrives as <script> twins rather than fetch(), so the page also works from file:// and
  // behind sandboxing proxies. Every request carries a stamp that changes with the data;
  // build_public.py keeps it in step.
  const DATA_V = "22f8ab53";
  window.__DEMO_DATA__ = window.__DEMO_DATA__ || {};
  const pending = new Map();
  function loadData(file) {
    if (window.__DEMO_DATA__[file]) return Promise.resolve(window.__DEMO_DATA__[file]);
    if (!pending.has(file)) {
      pending.set(file, new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = file.replace(/\.json$/, ".js") + (DATA_V ? "?v=" + DATA_V : "");
        el.onload = () => window.__DEMO_DATA__[file] ? resolve(window.__DEMO_DATA__[file])
          : reject(new Error(`${el.src} loaded but did not register ${file}`));
        el.onerror = () => { pending.delete(file); reject(new Error(`could not load ${el.src}`)); };
        document.head.appendChild(el);
      }));
    }
    return pending.get(file);
  }

  function fill(sel, items, value) {
    sel.innerHTML = items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    if (items.some(([v]) => v === value)) sel.value = value;
  }
  function readHash() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    return { tab: h.get("tab"), ds: h.get("ds"), lang: h.get("lang"), spk: h.get("spk") || "all" };
  }
  function writeHash() {
    const h = new URLSearchParams({ tab, ds: selDs.value, lang: selLang.value });
    if (tab === "speakers" && selSpk.value !== "all") h.set("spk", selSpk.value);
    try { history.replaceState(null, "", "#" + h.toString()); } catch (_) {}
  }

  function speakerChips(m) {
    const fromTable = m.gender_source === "metadata";
    const out = [`<span class="chip${fromTable ? "" : " dim"}" title="${fromTable ? "from the speaker annotation table" : "inferred from the speaker id"}">${esc(m.gender)}</span>`];
    if (m.voice) out.push(`<span class="chip accent" title="voice / accent">${esc(m.voice)}</span>`);
    return out.join("");
  }
  function scoreBadges(c) {
    const a = c.asr, v = c.asv;
    // A clip has no scores between a re-synthesis and the next transcription run. Say so rather
    // than showing a score that describes a previous rendition.
    if (!a) {
      return `<span class="badge na" title="${esc(c.unscored_reason || "no transcription report covers this audio")}">not re-scored</span>`
        + `<span class="badge">${dur(c.duration_sec)}</span>`;
    }
    return `<span class="badge ${a.row_max === 0 ? "ok" : ""}" title="${a.n_rows} transcribed fields, worst ${num(a.row_max)}">${a.metric.toUpperCase()} ${num(a.value)}</span>`
      + (v ? `<span class="badge" title="speaker similarity to the cloning reference">ASV ${v.cosine.toFixed(2)}</span>`
           : `<span class="badge na" title="not in the scored sample">ASV n/a</span>`)
      + `<span class="badge">${dur(c.duration_sec)}</span>`;
  }
  function questionText(q) {
    if (q.fields.question) return q.fields.question;
    const first = (q.transcript || "").split("\n")[0];
    return first.startsWith("Question: ") ? first.slice(10) : null;
  }
  function title(q) {
    const qt = questionText(q);
    if (qt) return qt;
    const kind = current.dataset.kind;
    if (kind === "article") return `News article read aloud, ${q.fields.n_words} words`;
    if (kind === "dialogue") return `Conversation of ${q.fields.n_turns} turns, ${q.fields.n_words} words`;
    return q.example_id;
  }
  function voiceLabel(c) {
    if (!c.pair) return speakerName(c.speaker_id);
    const names = c.pair.map((id) => {
      const s = current.speakers.find((x) => x.speaker_id === id);
      return s ? `${id} ${s.speaker_meta.gender}` : id;
    });
    return `Voices ${names.join(" and ")}`;
  }
  function speakerName(id) {
    const s = current.speakers.find((x) => x.speaker_id === id);
    return s ? `Speaker ${id} · ${esc(s.speaker_meta.gender)}${s.speaker_meta.voice ? " · " + esc(s.speaker_meta.voice) : ""}` : `Speaker ${id}`;
  }
  function questionHeader(q) {
    const f = q.fields, chips = [];
    if (f.article_id) chips.push(`article ${f.article_id}`);
    if (f.dialogue_id) chips.push(`dialogue ${f.dialogue_id}`);
    if (f.n_turns) chips.push(`${f.n_turns} turns`);
    if (f.n_words) chips.push(`${f.n_words} words`);
    if (f.subject) chips.push(pretty(f.subject));
    if (f.subject_category) chips.push(f.subject_category);
    if (f.category) chips.push(f.category);
    if (f.country) chips.push(f.country);
    if (f.cultural_label) chips.push(f.cultural_label === "CS" ? "culturally specific" : "culturally agnostic");
    if (f.answer) chips.push(`answer ${f.answer}`);
    return chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("");
  }
  function transcriptHtml(q) { return transcriptHtmlFor(current.dataset.kind, q); }
  function transcriptHtmlFor(kind, q) {
    if (kind !== "mcq" && kind !== "mcq_image") {
      return esc(q.transcript);
    }
    const lines = q.transcript.split("\n");
    return lines.map((l, i) => `<span class="${i === 0 ? "q" : "opt"}${q.fields.answer && l.startsWith(`Option ${q.fields.answer}:`) ? " ans" : ""}">${esc(l)}</span>`).join("");
  }

  function voiceRows(q, clips) {
    return clips.map((c) => `<tr>
        <td class="who">${voiceLabel(c)}</td>
        <td class="aud"><audio controls preload="none" src="${url(c.audio)}"></audio></td>
        <td class="badges">${scoreBadges(c)}</td></tr>`).join("");
  }
  function voiceColumns(q) {
    const kind = current.dataset.kind;
    const gender = (id) => { const s = current.speakers.find((x) => x.speaker_id === id); return s ? s.speaker_meta.gender : ""; };
    let cols;
    if (kind === "dialogue") {
      const half = Math.ceil(q.clips.length / 2);
      cols = [["Voice pairings", q.clips.slice(0, half)], ["", q.clips.slice(half)]];
    } else {
      const male = q.clips.filter((c) => gender(c.speaker_id) === "male");
      const female = q.clips.filter((c) => gender(c.speaker_id) === "female");
      const other = q.clips.filter((c) => !["male", "female"].includes(gender(c.speaker_id)));
      cols = [["Male voices", male.concat(other)], ["Female voices", female]];
    }
    return `<div class="two-col">${cols.map(([h, clips]) => `<div>
      ${h ? `<h4>${esc(h)}</h4>` : `<h4 aria-hidden="true">&nbsp;</h4>`}
      <table class="spk-table"><thead><tr><th>${kind === "dialogue" ? "Pairing" : "Speaker"}</th><th>Audio</th><th>Speech quality</th></tr></thead>
      <tbody>${voiceRows(q, clips)}</tbody></table></div>`).join("")}</div>`;
  }
  function renderQuestions() {
    view.innerHTML = current.questions.map((q) => `<article class="qcard">
      <div class="qhead"><h2>${esc(title(q))}</h2><div class="chips">${questionHeader(q)}</div></div>
      ${q.fields.summary ? `<p class="summary"><b>Reference summary.</b> ${esc(q.fields.summary)}</p>` : ""}
      ${q.fields.url ? `<p class="srclink"><a href="${esc(q.fields.url)}" target="_blank" rel="noopener">source article</a></p>` : ""}
      ${q.image ? `<img class="qimg" src="${url(q.image.src)}" width="${q.image.w}" height="${q.image.h}" alt="Image for this question" loading="lazy">` : ""}
      <details><summary>What the audio says</summary><p class="tx">${transcriptHtml(q)}</p></details>
      ${voiceColumns(q)}
      ${Object.keys(q.dropped_speakers || {}).length ? `<p class="dropped">Not shown: ${Object.entries(q.dropped_speakers).map(([s, why]) => `speaker ${esc(s)} (${esc(why)})`).join(", ")}.</p>` : ""}
    </article>`).join("");
  }

  function renderSpeakers() {
    const wanted = selSpk.value === "all" ? current.speakers : current.speakers.filter((s) => s.speaker_id === selSpk.value);
    view.innerHTML = wanted.map((s) => {
      const items = current.questions.map((q) => [q, q.clips.find(
        (c) => (c.pair ? c.pair.includes(s.speaker_id) : c.speaker_id === s.speaker_id))]).filter(([, c]) => c);
      return `<section class="speaker">
        <div class="speaker-head"><h2>Speaker ${esc(s.speaker_id)}</h2>${speakerChips(s.speaker_meta)}
</div>
        <div class="grid">${items.map(([q, c]) => `<article class="card">
          <h3>${esc(title(q))}</h3>
          <audio controls preload="none" src="${url(c.audio)}"></audio>
          <div class="badges">${scoreBadges(c)}</div>
          <details><summary>What the audio says</summary><p class="tx">${transcriptHtml(q)}</p></details>
        </article>`).join("")}</div></section>`;
    }).join("") || '<p class="empty">No speakers.</p>';
  }

  function render() {
    writeHash();
    about.hidden = tab !== "about";
    overview.hidden = tab !== "overview";
    board.hidden = tab !== "board";
    cite.hidden = tab !== "cite";
    const isPanel = PANELS.includes(tab);
    view.hidden = isPanel;
    controls.hidden = isPanel;
    wrapSpk.hidden = tab !== "speakers";
    if (tab === "questions") renderQuestions();
    else if (tab === "speakers") renderSpeakers();
  }

  async function onLanguage(wantSpk) {
    const d = index.datasets.find((x) => x.slug === selDs.value);
    const l = d.languages.find((x) => x.code === selLang.value);
    view.innerHTML = '<p class="loading">Loading…</p>';
    current = await loadData(l.file);
    fill(selSpk, [["all", "All speakers"], ...current.speakers.map((s) => [s.speaker_id, `Speaker ${s.speaker_id}`])], wantSpk);
    meta.textContent = [`${current.speakers.length} speakers`, `${current.questions.length} questions`,
      current.tts_engine, `${current.metric.toUpperCase()} from ${current.asr_backend}`,
      current.scoring_profile ? `profile ${current.scoring_profile}` : null].filter(Boolean).join(" · ");
    render();
  }
  async function onDataset(wantLang, wantSpk) {
    const d = index.datasets.find((x) => x.slug === selDs.value);
    const preferred = wantLang || (d.languages.some((l) => l.code === "English") ? "English" : d.languages[0].code);
    fill(selLang, d.languages.map((l) => [l.code, `${pretty(l.code)} (${l.n_speakers} speakers)`]), preferred);
    await onLanguage(wantSpk);
  }
  function renderRules() {
    const body = document.querySelector("#ds-rules tbody");
    if (!body) return;
    const featured = (kind, limit) => {
      if (kind === "mcq" || kind === "mcq_image") return "every field transcribed exactly";
      if (kind === "article") return `error at or under ${limit} or the language's 10th percentile`;
      return `weighted error at or under ${limit} over every turn`;
    };
    const mode = (xs) => xs.sort((a, b) => xs.filter((v) => v === a).length - xs.filter((v) => v === b).length).pop();
    body.innerHTML = index.datasets.map((d) => {
      const L = d.languages;
      const items = L.reduce((n, l) => n + l.n_questions, 0);
      const voices = mode(L.map((l) => l.renditions_per_item));
      const metrics = [...new Set(L.map((l) => l.metric.toUpperCase()))].join(" / ");
      const span = L[0].asv_span || "whole file";
      return `<tr><th scope="row">${esc(d.name)}<em>${L.length} language${L.length > 1 ? "s" : ""}</em></th>
        <td>${items}</td><td>${voices}${d.kind === "dialogue" ? " pairings" : ""}</td><td>${esc(metrics)}</td>
        <td>${esc(featured(d.kind, L[0].error_limit))}</td><td>${esc(span)}</td></tr>`;
    }).join("");
  }
  // Overview: one item per dataset with three of its voices, linking into the full view.
  const ov = { audio: new Audio(), row: null };
  ov.audio.preload = "none";
  function stopMini() {
    ov.audio.pause();
    if (ov.row) { ov.row.classList.remove("playing"); ov.row.querySelector(".bar").style.width = "0"; ov.row = null; }
  }
  ov.audio.addEventListener("timeupdate", () => {
    if (ov.row && ov.audio.duration) ov.row.querySelector(".bar").style.width = `${(ov.audio.currentTime / ov.audio.duration) * 100}%`;
  });
  ov.audio.addEventListener("ended", stopMini);
  function voiceParts(m, c) {
    const meta = (id) => { const sp = m.speakers.find((x) => x.speaker_id === id); return sp ? [sp.speaker_meta.gender, sp.speaker_meta.voice].filter(Boolean).join(" · ") : ""; };
    if (c.pair) return { name: `Voices ${c.pair.join(" + ")}`, sub: c.pair.map((id) => meta(id)).join("  |  ") };
    return { name: `Speaker ${c.speaker_id}`, sub: meta(c.speaker_id) };
  }
  function sampleLead(m, q) {
    const qt = questionText(q);
    if (qt) return qt;
    const snippet = (q.transcript || "").replace(/\s+/g, " ").slice(0, 110).trim();
    return m.dataset.kind === "dialogue" ? `“${snippet}…”` : `${snippet}…`;
  }
  function sampleKind(m, q) {
    const f = q.fields;
    if (m.dataset.kind === "article") return `News article · ${f.n_words} words`;
    if (m.dataset.kind === "dialogue") return `Conversation · ${f.n_turns} turns`;
    if (m.dataset.kind === "mcq_image") return `${f.category || pretty(f.subject)}`;
    return `${pretty(f.subject)} · ${f.subject_category || ""}`.replace(/ · $/, "");
  }
  async function renderSamples() {
    const box = $("samples");
    if (!box) return;
    const cards = await Promise.all(index.datasets.map(async (d) => {
      const l = d.languages.find((x) => x.code === "English") || d.languages[0];
      const m = await loadData(l.file);
      const q = m.questions[0];
      const gender = (id) => { const sp = m.speakers.find((x) => x.speaker_id === id); return sp ? sp.speaker_meta.gender : ""; };
      let pick = q.clips.slice(0, 3);
      if (!q.clips[0].pair) {
        const males = q.clips.filter((c) => gender(c.speaker_id) === "male");
        const females = q.clips.filter((c) => gender(c.speaker_id) === "female");
        if (males.length >= 2 && females.length >= 1) {
          pick = [males[0], males[1], females[0]].sort((a, b) => Number(a.speaker_id) - Number(b.speaker_id));
        }
      }
      const rows = pick.map((c) => {
        const v = voiceParts(m, c);
        return `<div class="vrow" data-src="${url(c.audio)}">
          <button class="play" type="button" aria-label="play ${esc(v.name)}"><span class="tri"></span></button>
          <div class="vtext"><span class="vname">${esc(v.name)}</span><span class="vsub">${esc(v.sub)}</span></div>
          <span class="vdur">${dur(c.duration_sec)}</span>
          <span class="track"><span class="bar"></span></span>
        </div>`;
      }).join("");
      return `<article class="sample">
        <header><div><b>${esc(d.name)}</b><span class="sub">${d.languages.length} language${d.languages.length > 1 ? "s" : ""} · showing ${esc(pretty(l.code))}</span></div></header>
        <div class="srowhead"><span class="skind">${esc(sampleKind(m, q))}</span><button class="peek-btn" type="button" data-ds="${esc(d.slug)}" data-lang="${esc(l.code)}">View item${q.image ? " and image" : ""}</button></div>
        <div class="voices">${rows}</div>
        <a class="more" href="#tab=questions&ds=${esc(d.slug)}&lang=${esc(l.code)}" data-ds="${esc(d.slug)}" data-lang="${esc(l.code)}">All ${q.clips.length} voices with scores<span aria-hidden="true"> →</span></a>
      </article>`;
    }));
    box.innerHTML = cards.join("");
    box.querySelectorAll("a.more").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); goTo("questions", a.dataset.ds, a.dataset.lang);
    }));
    const peek = $("peek"), peekBody = $("peek-body");
    box.querySelectorAll(".peek-btn").forEach((b) => b.addEventListener("click", async () => {
      const d = index.datasets.find((x) => x.slug === b.dataset.ds);
      const l = d.languages.find((x) => x.code === b.dataset.lang);
      const m = await loadData(l.file); const q = m.questions[0];
      peekBody.innerHTML = `<p class="peek-kind">${esc(d.name)} · ${esc(pretty(l.code))} · ${esc(sampleKind(m, q))}</p>`
        + (q.image ? `<img class="peek-img" src="${url(q.image.src)}" width="${q.image.w}" height="${q.image.h}" alt="">` : "")
        + `<p class="tx">${transcriptHtmlFor(d.kind, q)}</p>`
        + (q.fields.summary ? `<p class="summary"><b>Reference summary.</b> ${esc(q.fields.summary)}</p>` : "");
      peek.showModal();
    }));
    // fade out before the dialog actually closes; the fade in is pure CSS via @starting-style
    const closePeek = () => {
      if (!peek.open || peek.classList.contains("closing")) return;
      peek.classList.add("closing");
      const done = () => { peek.classList.remove("closing"); peek.close(); };
      let fired = false;
      peek.addEventListener("transitionend", () => { if (!fired) { fired = true; done(); } }, { once: true });
      setTimeout(() => { if (!fired) { fired = true; done(); } }, 260);
    };
    peek.querySelector(".close").addEventListener("click", closePeek);
    peek.addEventListener("click", (e) => { if (e.target === peek) closePeek(); });
    peek.addEventListener("cancel", (e) => { e.preventDefault(); closePeek(); });
    box.querySelectorAll(".vrow").forEach((row) => row.querySelector(".play").addEventListener("click", () => {
      if (ov.row === row) { stopMini(); return; }
      stopMini();
      document.querySelectorAll("audio").forEach((x) => x.pause());
      ov.audio.src = row.dataset.src; ov.row = row; row.classList.add("playing");
      ov.audio.play().catch(stopMini);
    }));
  }

  // ---- Leaderboard: aggregate scores from the repository's docs/leaderboard.csv ----
  const LB_DS = [["global_mmlu", "Spoken Global MMLU"], ["cvqa", "Spoken CVQA"], ["crosssum", "Spoken CrossSum"], ["samsum", "Spoken SAMSum"]];
  const LB_METRIC = { accuracy: "Accuracy", bertscore: "BERTScore", consistency: "Consistency", rouge1: "ROUGE-1", rouge2: "ROUGE-2", rougeL: "ROUGE-L" };
  const LB_SHORT = { accuracy: "Acc", bertscore: "BERTScore" };
  const LANG_ORDER = ["en", "zh", "ko", "ja", "hi", "pt", "es", "de", "fr", "it"];
  const LANG_NAME = { en: "English", zh: "Chinese", ko: "Korean", ja: "Japanese", hi: "Hindi", pt: "Portuguese", es: "Spanish", de: "German", fr: "French", it: "Italian" };
  let lb = null;
  const lbSort = { overall: null, detail: null };   // {col, dir}; null keeps the paper's model order
  const perf = (ds) => (ds === "global_mmlu" || ds === "cvqa" ? "accuracy" : "bertscore");
  const consLabel = (ds) => (ds === "global_mmlu" || ds === "cvqa" ? "C<sup>qa</sup>" : "C<sup>sum</sup>");
  const cell = (v, cls) => (v == null ? `<td class="num na ${cls || ""}" title="not evaluated: no image input"></td>` : `<td class="num ${cls || ""}">${v.toFixed(1)}</td>`);
  function sortedModels(which, value) {
    const s = lbSort[which], models = lb.models.slice();
    if (!s) return models;
    return models.sort((a, b) => {
      const x = value(a, s.col), y = value(b, s.col);
      if (x == null || y == null) return (x == null) - (y == null);
      return s.dir * (x - y);
    });
  }
  function sortHead(which, col, label, cls) {
    const s = lbSort[which], on = s && s.col === col;
    return `<th scope="col" class="num ${cls || ""}" aria-sort="${on ? (s.dir < 0 ? "descending" : "ascending") : "none"}"><button type="button" data-which="${which}" data-col="${esc(col)}">${label}<span class="arr" aria-hidden="true">${on ? (s.dir < 0 ? "▼" : "▲") : ""}</span></button></th>`;
  }
  function renderOverall() {
    const cols = LB_DS.flatMap(([ds]) => [[ds, perf(ds)], [ds, "consistency"]]);
    const val = (m, col) => { const [ds, metric] = col.split("|"); return lb.scores[ds]?.[metric]?.[m]?.average; };
    $("lb-overall").innerHTML = `<caption class="sr">Performance and speaker consistency of each model on the four tasks</caption>
      <thead><tr><th scope="col" rowspan="2" class="model">Model</th>${LB_DS.map(([, n]) => `<th scope="colgroup" colspan="2" class="grp">${n}</th>`).join("")}</tr>
      <tr>${cols.map(([ds, metric], i) => sortHead("overall", `${ds}|${metric}`, metric === "consistency" ? consLabel(ds) : LB_SHORT[metric], i % 2 ? "" : "gl")).join("")}</tr></thead>
      <tbody>${sortedModels("overall", val).map((m) => `<tr><th scope="row" class="model">${esc(m)}</th>${cols.map(([ds, metric], i) => cell(val(m, `${ds}|${metric}`), i % 2 ? "" : "gl")).join("")}</tr>`).join("")}</tbody>`;
  }
  function renderDetail() {
    const ds = $("lb-ds").value, metric = $("lb-metric").value, table = lb.scores[ds][metric];
    const have = new Set(Object.values(table).flatMap((r) => Object.keys(r)));
    const langs = LANG_ORDER.filter((l) => have.has(l));
    const cols = langs.length > 1 ? langs.concat(["average"]) : langs;
    const val = (m, col) => table[m]?.[col];
    $("lb-detail").innerHTML = `<caption class="sr">Per-language scores for the selected task and metric</caption>
      <thead><tr><th scope="col" class="model">Model</th>${cols.map((c) => sortHead("detail", c, c === "average" ? "Average" : `<abbr title="${LANG_NAME[c]}">${c}</abbr>`, c === "average" ? "gl" : "")).join("")}</tr></thead>
      <tbody>${sortedModels("detail", val).map((m) => `<tr><th scope="row" class="model">${esc(m)}</th>${cols.map((c) => cell(val(m, c), c === "average" ? "gl" : "")).join("")}</tr>`).join("")}</tbody>`;
  }
  function fillMetrics() {
    const ds = $("lb-ds").value, keep = $("lb-metric").value;
    const order = [perf(ds), "consistency", "rouge1", "rouge2", "rougeL"].filter((m) => lb.scores[ds][m]);
    fill($("lb-metric"), order.map((m) => [m, m === "consistency" ? (perf(ds) === "accuracy" ? "Consistency (C^qa)" : "Consistency (C^sum)") : LB_METRIC[m]]), keep);
  }
  async function initBoard() {
    lb = await loadData("data/leaderboard.json");
    fill($("lb-ds"), LB_DS, "global_mmlu");
    fillMetrics(); renderOverall(); renderDetail();
    $("lb-ds").addEventListener("change", () => { lbSort.detail = null; fillMetrics(); renderDetail(); });
    $("lb-metric").addEventListener("change", renderDetail);
    board.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-which]");
      if (!b) return;
      const s = lbSort[b.dataset.which];
      // first click sorts best-first, second reverses, third returns to the paper's order
      lbSort[b.dataset.which] = !s || s.col !== b.dataset.col ? { col: b.dataset.col, dir: -1 } : s.dir < 0 ? { col: s.col, dir: 1 } : null;
      (b.dataset.which === "overall" ? renderOverall : renderDetail)();
      board.querySelector(`button[data-which="${b.dataset.which}"][data-col="${CSS.escape(b.dataset.col)}"]`)?.focus();
    });
  }
  function initChrome() {
    $("links").innerHTML = LINKS.map(([name, href]) => href
      ? `<a class="btn primary" href="${esc(href)}" target="_blank" rel="noopener">${esc(name)}</a>`
      : `<span class="btn off" title="link will be added at publication">${esc(name)} <small>soon</small></span>`).join("")
      + `<a class="btn" href="#tab=cite" data-tab="cite">BibTeX</a>`;
    $("links").querySelector("[data-tab]").addEventListener("click", (e) => { e.preventDefault(); setTab("cite"); });
    $("bib-copy").addEventListener("click", async () => {
      const text = $("bib").textContent, b = $("bib-copy");
      try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; }
      catch (_) { const r = document.createRange(); r.selectNodeContents($("bib")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected: press Ctrl+C"; }
      setTimeout(() => { b.textContent = "Copy"; }, 2500);
    });
  }
  function setTab(t) {
    tab = t;
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === t));
    render();
  }
  async function goTo(t, ds, lang) {
    tab = t;
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === t));
    fill(selDs, index.datasets.map((d) => [d.slug, d.name]), ds);
    await onDataset(lang);
    window.scrollTo({ top: 0 });
  }
  async function start() {
    index = await loadData("data/index.json");
    initChrome();
    initBoard().catch((e) => { $("lb-overall").innerHTML = `<caption class="empty">Could not load the leaderboard: ${esc(e)}</caption>`; });
    renderRules();
    renderSamples().catch((e) => { const b = $("samples"); if (b) b.innerHTML = `<p class="empty">${esc(e)}</p>`; });
    $("gen").textContent = index.generated_at;
    const langs = new Set(), spks = new Set();
    let clips = 0, qs = 0;
    index.datasets.forEach((d) => d.languages.forEach((l) => {
      langs.add(`${d.slug}/${l.code}`); spks.add(`${d.slug}/${l.code}`); clips += l.n_clips; qs += l.n_questions;
    }));
    $("stats").innerHTML = `On this page you can listen to <b>${qs}</b> items drawn from `
      + `<b>${langs.size}</b> dataset and language pairs, in <b>${clips}</b> separate renditions.`;
    const want = readHash();
    if (want.tab && document.querySelector(`#tabs button[data-tab="${CSS.escape(want.tab)}"]`)) tab = want.tab;
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    fill(selDs, index.datasets.map((d) => [d.slug, d.name]), want.ds);
    await onDataset(want.lang, want.spk);
  }

  document.addEventListener("play", (e) => {
    document.querySelectorAll("audio").forEach((a) => { if (a !== e.target) a.pause(); });
    if (e.target !== ov.audio) stopMini();
  }, true);
  document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  selDs.addEventListener("change", () => onDataset());
  selLang.addEventListener("change", () => onLanguage());
  selSpk.addEventListener("change", render);
  start().catch((e) => { view.innerHTML = `<p class="empty">Failed to load manifest: ${esc(e)}</p>`; });
})();
