(() => {
  const $ = (id) => document.getElementById(id);
  const selDs = $("sel-ds"), selLang = $("sel-lang"), selSpk = $("sel-spk");
  const view = $("view"), meta = $("meta"), wrapSpk = $("wrap-spk");
  const board = $("board"), cite = $("cite");
  const PANELS = ["overview", "board", "cite"];
  const overview = $("overview"), controls = $("controls");
  let index = null, current = null, tab = "overview", listenView = "item";

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const dur = (s) => `${Math.round(s)} s`;
  const num = (m) => m.toFixed(m === 0 ? 2 : 3);
  const pretty = (s) => String(s).replace(/_/g, " ");
  // Asset paths can contain characters that must be percent-encoded.
  const url = (p) => esc(encodeURI(p));

  // Outbound links. An empty URL renders the button as "coming soon" instead of a dead link.
  // [label, url, icon]
  const LINKS = [
    ["Paper", "", "Paper"],
    ["3MSpeechBench", "", "Dataset"],
    ["3MSpeechBench-Lite", "https://huggingface.co/datasets/ntunlplab/3MSpeechBench-Lite", "Dataset"],
    ["Code", "https://github.com/ntunlplab/3mspeechbench", "Code"],
  ];
  // Scale of the two releases. Full: paper Table 1 (46,342 instances, 12,096 h; 50 voices per language).
  // Lite: the 10 designated voices per language, measured on the released audio (dataset card).
  // 2026-12-17: both include Traditional Chinese and Russian. Lite hours are the durations of the released files
  // (phase2/artifacts/hf_release). Full adds to the paper figure the measured hours of the two new languages;
  // Russian has its ten Lite voices so far (the other 40 are being synthesized).
  const RELEASES = {
    full: { items: 50801, hours: 13128, voices: 600, perLang: 50,
      byItems: [["Global MMLU", 22658], ["SAMSum", 13386], ["CVQA", 7841], ["CrossSum", 6916]],
      byHours: [["Global MMLU", 6655], ["CrossSum", 4300], ["SAMSum", 1332], ["CVQA", 841]] },
    lite: { items: 41852, hours: 8200, voices: 120, perLang: 10,
      byItems: [["Global MMLU", 22658], ["CVQA", 7841], ["CrossSum", 6916], ["SAMSum", 4437]],
      byHours: [["CrossSum", 4300], ["Global MMLU", 2262], ["SAMSum", 1227], ["CVQA", 411]] },
  };
  // each model's Hugging Face page
  const MODEL_URL = {
    "Qwen3-Omni 30B": "Qwen/Qwen3-Omni-30B-A3B-Instruct", "Voxtral Small 24B": "mistralai/Voxtral-Small-24B-2507", "Voxtral Mini 3B": "mistralai/Voxtral-Mini-3B-2507",
    "Gemma 4 E4B": "google/gemma-4-E4B-it", "Gemma 4 E2B": "google/gemma-4-E2B-it", "Gemma 3n E4B": "google/gemma-3n-E4B-it", "Gemma 3n E2B": "google/gemma-3n-E2B-it",
    "Kimi-Audio 7B": "moonshotai/Kimi-Audio-7B-Instruct", "Phi-4-MM": "microsoft/Phi-4-multimodal-instruct",
  };
  const modelLink = (m) => MODEL_URL[m] ? `<a class="mlink" href="https://huggingface.co/${MODEL_URL[m]}" target="_blank" rel="noopener" title="${esc(MODEL_URL[m])} on Hugging Face">${esc(m)}</a>` : esc(m);
  const MODEL_ICON = [[/^Qwen/, "qwen"], [/^Voxtral/, "mistral"], [/^Gemma/, "gemma"], [/^Kimi/, "kimi"], [/^Phi/, "microsoft"]];
  // Brand marks from Simple Icons (CC0): arXiv, Hugging Face, GitHub. They take the button's text colour.
  const ICON = {
      "Paper": "M3.8423 0a1.0037 1.0037 0 0 0-.922.6078c-.1536.3687-.0438.6275.2938 1.1113l6.9185 8.3597-1.0223 1.1058a1.0393 1.0393 0 0 0 .003 1.4229l1.2292 1.3135-5.4391 6.4444c-.2803.299-.4538.823-.2971 1.1986a1.0253 1.0253 0 0 0 .9585.635.9133.9133 0 0 0 .6891-.3405l5.783-6.126 7.4902 8.0051a.8527.8527 0 0 0 .6835.2597.9575.9575 0 0 0 .8777-.6138c.1577-.377-.017-.7502-.306-1.1407l-7.0518-8.3418 1.0632-1.13a.9626.9626 0 0 0 .0089-1.3165L4.6336.4639s-.3733-.4535-.768-.463zm0 .272h.0166c.2179.0052.4874.2715.5644.3639l.005.006.0052.0055 10.169 10.9905a.6915.6915 0 0 1-.0072.945l-1.0666 1.133-1.4982-1.7724-8.5994-10.39c-.3286-.472-.352-.6183-.2592-.841a.7307.7307 0 0 1 .6704-.4401Zm14.341 1.5701a.877.877 0 0 0-.6554.2418l-5.6962 6.1584 1.6944 1.8319 5.3089-6.5138c.3251-.4335.479-.6603.3247-1.0292a1.1205 1.1205 0 0 0-.9763-.689zm-7.6557 12.2823 1.3186 1.4135-5.7864 6.1295a.6494.6494 0 0 1-.4959.26.7516.7516 0 0 1-.706-.4669c-.1119-.2682.0359-.6864.2442-.9083l.0051-.0055.0047-.0055z",
      "Dataset": "M1.4446 11.5059c0 1.1021.1673 2.1585.4847 3.1563-.0378-.0028-.0691-.0058-.1058-.0058-.4209 0-.8015.16-1.0704.4512-.3454.3737-.4984.8335-.4316 1.293a1.576 1.576 0 0 0 .2148.5978c-.2319.1864-.4018.4456-.4844.7578-.0646.2448-.131.7543.2149 1.2794a1.4552 1.4552 0 0 0-.0625.1055c-.208.3923-.2207.8372-.0371 1.25.2783.6258.9696 1.1175 2.3126 1.6467.8356.3292 1.5988.5411 1.6056.543 1.1046.2847 2.104.4277 2.969.4277 1.4173 0 2.4754-.3849 3.1525-1.1446 1.538.2651 2.791.1403 3.592.006.6773.7555 1.7332 1.1387 3.1467 1.1387.8649 0 1.8643-.143 2.969-.4278.0068-.0019.77-.2138 1.6056-.543 1.343-.5292 2.0343-1.0208 2.3126-1.6466.1836-.4129.171-.8577-.037-1.25a1.4685 1.4685 0 0 0-.0626-.1056c.346-.525.2795-1.0346.2149-1.2793-.0826-.3122-.2525-.5714-.4844-.7579.11-.1816.1831-.3788.2148-.5977.0669-.4595-.0862-.9193-.4316-1.293-.2688-.2913-.6495-.4513-1.0704-.4513-.0209 0-.0376.0008-.0588.0018.3162-.9966.4846-2.0518.4846-3.1523 0-5.807-4.7362-10.5144-10.5789-10.5144-5.8426 0-10.5788 4.7073-10.5788 10.5144Zm10.5788-9.4831c5.2727 0 9.5476 4.246 9.5476 9.483a9.4201 9.4201 0 0 1-.2696 2.2365c-.0039-.0047-.0079-.011-.0117-.0156-.274-.3255-.6679-.5059-1.1075-.5059-.352 0-.714.1155-1.0763.3438-.2403.1517-.5058.422-.7793.7598-.2534-.3492-.608-.5832-1.0137-.6465a1.5174 1.5174 0 0 0-.2344-.0176c-.9263 0-1.4828.7993-1.6935 1.5177-.1046.2426-.6065 1.3482-1.3614 2.0978-1.1681 1.1601-1.4458 2.3534-.8396 3.6382-.843.1029-1.5836.0927-2.365-.006.5906-1.212.3626-2.4388-.8426-3.6322-.755-.7496-1.2568-1.8552-1.3614-2.0978-.2107-.7184-.7673-1.5177-1.6935-1.5177-.078 0-.1568.0054-.2344.0176-.4057.0633-.7604.2973-1.0137.6465-.2735-.3379-.539-.6081-.7794-.7598-.3622-.2283-.7243-.3438-1.0762-.3438-.4266 0-.8094.171-1.0821.4786a9.4208 9.4208 0 0 1-.2598-2.1936c0-5.237 4.2749-9.483 9.5475-9.483zM8.6443 7.0036c-.4838.0043-.9503.2667-1.1934.7227-.3536.6633-.1006 1.4873.5645 1.84.351.1862.4883-.5261.836-.6485.3107-.1095.841.399 1.0078.086.3536-.6634.1025-1.4874-.5625-1.84a1.3659 1.3659 0 0 0-.6524-.1602Zm6.8403 0c-.2199-.002-.4426.05-.6504.1602-.665.3526-.9181 1.1766-.5645 1.84.1669.313.6971-.1955 1.0079-.086.3476.1224.4867.8347.838.6485.6649-.3527.916-1.1767.5624-1.84-.243-.456-.7096-.7184-1.1934-.7227Zm-9.7565 1.418a.8768.8768 0 0 0-.877.877c0 .4846.3925.877.877.877a.8768.8768 0 0 0 .877-.877.8768.8768 0 0 0-.877-.877zm12.6434 0c-.4845 0-.879.3925-.879.877 0 .4846.3945.877.879.877a.8768.8768 0 0 0 .877-.877.8768.8768 0 0 0-.877-.877zM8.7927 11.459c-.179-.003-.2793.1107-.2793.416 0 .8097.3874 2.125 1.4279 2.924.207-.7123 1.3453-1.2832 1.5079-1.2012.2315.1167.2191.4417.6074.7266.3884-.285.374-.6098.6056-.7266.1627-.082 1.3009.4889 1.5079 1.2012 1.0404-.799 1.4278-2.1144 1.4278-2.924 0-1.2212-1.583.6402-3.5413.6485-1.4686-.0061-2.7266-1.0558-3.2639-1.0645zM4.312 14.4768c.5792.365 1.6964 2.2751 2.1056 3.0177.1371.2488.371.3536.582.3536.4188 0 .7465-.4138.0391-.9395-1.0636-.791-.6914-2.0846-.1836-2.1642a.4302.4302 0 0 1 .0664-.004c.4616 0 .666.7892.666.7892s.5959 1.4898 1.6213 2.508c.942.9356 1.062 1.703.4961 2.6661-.0164-.004-.0159.0236-.1484.2149-.1853.2673-.4322.4688-.7188.6152-.5062.2269-1.1397.2696-1.7833.2696-1.037 0-2.1017-.1824-2.6975-.336-.0293-.0075-3.6505-.9567-3.1916-1.8224.0771-.1454.2033-.2031.3633-.2031.6463 0 1.823.9551 2.3283.9551.113 0 .196-.0865.2285-.2031.2249-.8045-3.2787-1.0522-2.9846-2.1642.0519-.1967.193-.2757.3907-.2754.854 0 2.7704 1.4923 3.172 1.4923.0307 0 .0525-.0085.0645-.0274.2012-.3227.1096-.5865-1.3087-1.4395-1.4182-.8533-2.4315-1.329-1.8653-1.9416.0651-.0707.1574-.1015.2695-.1015.8611.0002 2.8948 1.84 2.8948 1.84s.5487.5683.8809.5683c.0762 0 .1416-.0315.1855-.1054.2355-.3946-2.1858-2.2183-2.3224-2.971-.0926-.51.0641-.7676.3555-.7676-.0006.008.1701-.0285.4942.1759zm16.2257.5918c-.1366.7526-2.5579 2.5764-2.3224 2.9709.044.074.1092.1055.1855.1055.3321 0 .881-.5684.881-.5684s2.0336-1.8397 2.8947-1.84c.1121 0 .2044.0308.2695.1016.5662.6125-.447 1.0882-1.8653 1.9415-1.4183.853-1.51 1.1168-1.3087 1.4396.012.0188.0337.0273.0644.0273.4016 0 2.3181-1.4923 3.1721-1.4923.1977-.0002.3388.0787.3907.2754.294 1.112-3.2095 1.3597-2.9846 2.1642.0325.1166.1156.2032.2285.2032.5054 0 1.682-.9552 2.3283-.9552.16 0 .2862.0577.3633.2032.459.8656-3.1623 1.8149-3.1916 1.8224-.5958.1535-1.6605.336-2.6975.336-.6351 0-1.261-.0409-1.7638-.2599-.2949-.1472-.5488-.3516-.7383-.625-.0411-.0682-.1026-.1476-.1426-.205-.5726-.9679-.455-1.7371.4903-2.676 1.0254-1.0182 1.6212-2.508 1.6212-2.508s.2044-.7891.666-.7891a.4318.4318 0 0 1 .0665.0039c.5078.0796.88 1.3732-.1836 2.1642-.7074.5257-.3797.9395.039.9395.211 0 .445-.1047.5821-.3535.4092-.7426 1.5264-2.6527 2.1056-3.0178.5588-.3524.99-.1816.8497.5918z",
      "Code": "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
      "BibTeX": "M4 6h6v6c0 3.3-2.2 5.6-5.4 6l-.6-1.8c1.7-.5 2.7-1.6 2.9-3.2H4V6zm10 0h6v6c0 3.3-2.2 5.6-5.4 6l-.6-1.8c1.7-.5 2.7-1.6 2.9-3.2H14V6z"
  };
  // brand colours: arXiv red, Hugging Face's own multi-colour mark; GitHub's mark is monochrome by design
  const icon = (name) => name === "Dataset" ? `<img class="ico" src="figs/icons/huggingface.svg" alt="" width="18" height="18">`
    : ICON[name] ? `<svg class="ico ico-${name.toLowerCase()}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICON[name]}"/></svg>` : "";
  // Data arrives as <script> twins rather than fetch(), so the page also works from file:// and
  // behind sandboxing proxies. Every request carries a stamp that changes with the data;
  // build_public.py keeps it in step.
  const DATA_V = "a7d40a7c";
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
    // the two Listen tabs used to be separate; their old links still land on the right view
    const t = h.get("tab"), old = { questions: "item", speakers: "speaker" }[t];
    return { tab: old ? "listen" : t, view: old || (h.get("view") === "speaker" ? "speaker" : "item"),
      ds: h.get("ds"), lang: h.get("lang"), spk: h.get("spk") || "all" };
  }
  function writeHash() {
    const h = new URLSearchParams({ tab, ds: selDs.value, lang: selLang.value });
    if (tab === "listen" && listenView === "speaker") { h.set("view", "speaker"); if (selSpk.value !== "all") h.set("spk", selSpk.value); }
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
    const tip = (cls, label, head, body, detail) =>
      `<span class="badge ${cls}" tabindex="0" data-tip-h="${esc(head)}" data-tip="${esc(body)}"${detail ? ` data-tip-d="${esc(detail)}"` : ""}>${label}</span>`;
    const ASV_TEXT = "Cosine similarity between this recording and the voice's cloning reference, over the whole file up to 60 s. Higher means closer to the original voice." + (c.pair ? " For a conversation, the lower of the two voices." : "");
    if (!a) {
      return tip("na", "not re-scored", "Not re-scored", "The audio was re-synthesized after the last scoring run, so no figure is shown rather than a stale one.", c.unscored_reason || "")
        + `<span class="badge">${dur(c.duration_sec)}</span>`;
    }
    const cer = a.metric.toLowerCase() === "cer";
    return tip(a.row_max === 0 ? "ok" : "", `${a.metric.toUpperCase()} ${num(a.value)}`,
        cer ? "CER: character error rate" : "WER: word error rate",
        `Transcription error against the source text. Two recognizers transcribe the recording and the lower error is kept. 0 means every ${cer ? "character" : "word"} was recognized.` + (cer ? " Used for Chinese, Japanese and Korean." : ""), "")
      + (v ? tip("", `ASV ${v.cosine.toFixed(2)}`, "ASV: speaker similarity", ASV_TEXT, "")
           : tip("na", "ASV n/a", "ASV: speaker similarity", ASV_TEXT, "This recording is not in the scored sample."))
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
    // each voice opens that speaker's own list
    const link = (id, text) => current.speakers.some((x) => x.speaker_id === id)
      ? `<button type="button" class="jump" data-spk="${esc(id)}" title="All recordings of speaker ${esc(id)}">${text}</button>` : text;
    if (!c.pair) {
      const s = current.speakers.find((x) => x.speaker_id === c.speaker_id), m = s && s.speaker_meta;
      return link(c.speaker_id, `Speaker ${esc(c.speaker_id)}`) + (m ? `<span class="vmeta">${esc([m.gender, m.voice].filter(Boolean).join(" · "))}</span>` : "");
    }
    const names = c.pair.map((id) => {
      const s = current.speakers.find((x) => x.speaker_id === id);
      return link(id, esc(s ? `${id} ${s.speaker_meta.gender}` : id));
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
  // Spoken SAMSum: one turn per line, laid out as a chat. The first participant sits on the left,
  // the second on the right. Each dialogue has one female and one male participant.
  const DIALOGUE_GENDER = { Tommy: "male", Tara: "female", Ron: "male", Dorothy: "female", Emily: "female", Giorgio: "male" };
  function dialogueHtml(text) {
    const turns = text.split("\n").map((l) => l.match(/^([^:]{1,40}):\s*(.*)$/)).filter(Boolean).map((m) => [m[1].trim(), m[2].trim()]);
    if (!turns.length) return esc(text);
    const first = turns[0][0];
    return `<span class="dlg">${turns.map(([who, said], i) => {
      const g = DIALOGUE_GENDER[who] || "", head = i === 0 || turns[i - 1][0] !== who;
      return `<span class="turn ${who === first ? "l" : "r"} ${g}">${head ? `<span class="who">${esc(who)}${g ? `<i>${g}</i>` : ""}</span>` : ""}<span class="said">${esc(said)}</span></span>`;
    }).join("")}</span>`;
  }
  function transcriptHtml(q) { return transcriptHtmlFor(current.dataset.kind, q); }
  function transcriptHtmlFor(kind, q) {
    if (kind === "dialogue") return dialogueHtml(q.transcript);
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
    view.innerHTML = current.questions.map((q, i) => `<article class="qcard" id="q-${i}">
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
      // a conversation voice appears in several pairings; list every one
      const items = current.questions.flatMap((q, i) => q.clips.filter(
        (c) => (c.pair ? c.pair.includes(s.speaker_id) : c.speaker_id === s.speaker_id)).map((c) => [q, c, i]));
      if (!items.length) return "";
      return `<section class="speaker">
        <div class="speaker-head"><h2>Speaker ${esc(s.speaker_id)}</h2>${speakerChips(s.speaker_meta)}
</div>
        <table class="spk-table byspk"><thead><tr><th>Item</th><th>Audio</th><th>Speech quality</th></tr></thead>
        <tbody>${items.map(([q, c, i]) => `<tr>
          <td class="what"><button type="button" class="jump" data-q="${i}" title="This item in every voice">${esc(title(q))}</button>${
            c.pair ? `<span class="with">with voice ${esc(c.pair.find((id) => id !== s.speaker_id) || s.speaker_id)}</span>` : ""}</td>
          <td class="aud"><audio controls preload="none" src="${url(c.audio)}"></audio></td>
          <td class="badges">${scoreBadges(c)}</td></tr>`).join("")}</tbody></table></section>`;
    }).join("") || '<p class="empty">No speakers.</p>';
  }

  function render() {
    writeHash();
    overview.hidden = tab !== "overview";
    board.hidden = tab !== "board";
    cite.hidden = tab !== "cite";
    const isPanel = PANELS.includes(tab);
    view.hidden = isPanel;
    controls.hidden = isPanel;
    const bySpk = tab === "listen" && listenView === "speaker";
    wrapSpk.hidden = !bySpk;
    document.querySelectorAll("#viewseg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === listenView)));
    if (bySpk) renderSpeakers();
    else if (tab === "listen") renderQuestions();
  }

  async function onLanguage(wantSpk) {
    const d = index.datasets.find((x) => x.slug === selDs.value);
    const l = d.languages.find((x) => x.code === selLang.value);
    view.innerHTML = '<p class="loading">Loading…</p>';
    current = await loadData(l.file);
    fill(selSpk, [["all", "All speakers"], ...current.speakers.map((s) => [s.speaker_id, `Speaker ${s.speaker_id}`])], wantSpk);
    meta.textContent = [`${current.speakers.length} speakers`, `${current.questions.length} questions`,
      current.tts_engine, `${current.metric.toUpperCase()} from ${current.asr_backend}`,
      current.scoring_profile ? `profile ${current.scoring_profile}` : null, current.note || null].filter(Boolean).join(" · ");
    render();
  }
  async function onDataset(wantLang, wantSpk) {
    const d = index.datasets.find((x) => x.slug === selDs.value);
    const preferred = wantLang || (d.languages.some((l) => l.code === "English") ? "English" : d.languages[0].code);
    fill(selLang, d.languages.map((l) => [l.code, `${pretty(l.code)} (${l.n_speakers} speakers${l.preview ? ", preview" : ""})`]), preferred);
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
  const OVERVIEW_SKIP_VOICE = { samsum: "5" };
  async function renderSamples() {
    const box = $("samples");
    if (!box) return;
    const cards = await Promise.all(index.datasets.map(async (d) => {
      const l = d.languages.find((x) => x.code === "English") || d.languages[0];
      const m = await loadData(l.file);
      const q = m.questions[0];
      const gender = (id) => { const sp = m.speakers.find((x) => x.speaker_id === id); return sp ? sp.speaker_meta.gender : ""; };
      // the conversation is casual, and voice 5 reads it too formally: show the pairings without it
      const skip = OVERVIEW_SKIP_VOICE[d.slug];
      const casual = skip ? q.clips.filter((c) => c.pair && !c.pair.includes(skip)) : [];
      let pick = (casual.length >= 3 ? casual : q.clips).slice(0, 3);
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
      return `<article class="sample" role="tabpanel" data-ds="${esc(d.slug)}">
        <header><div><b>${esc(d.name)}</b><span class="sub">${d.languages.length} language${d.languages.length > 1 ? "s" : ""} · showing ${esc(pretty(l.code))}</span></div></header>
        <div class="srowhead"><span class="skind">${esc(sampleKind(m, q))}</span></div>
        <div class="sbody"><div class="stext">${q.image ? `<img class="simg2" src="${url(q.image.src)}" width="${q.image.w}" height="${q.image.h}" alt="Image for this question" loading="lazy">` : ""}<div class="spoil" data-open="true"><p class="tx clamp${d.kind === "dialogue" ? " isdlg" : ""}" aria-hidden="false">${transcriptHtmlFor(d.kind, q)}</p><button type="button" class="spoil-btn" aria-pressed="true"><span class="s-on">Show the text</span><span class="s-off">Hide the text</span></button></div></div>
        <div class="voices">${rows}</div></div>
        <a class="more" href="#tab=listen&ds=${esc(d.slug)}&lang=${esc(l.code)}" data-ds="${esc(d.slug)}" data-lang="${esc(l.code)}">All ${q.clips.length} voices with scores<span aria-hidden="true"> →</span></a>
      </article>`;
    }));
    box.innerHTML = cards.join("");
    // one dataset at a time, switched by a row of tabs
    const stabs = $("stabs"), panels = [...box.querySelectorAll(".sample")];
    const setSpoil = (s, open) => {
      s.dataset.open = String(open); s.querySelector(".tx").setAttribute("aria-hidden", String(!open));
      s.querySelector(".spoil-btn").setAttribute("aria-pressed", String(open));
    };
    box.querySelectorAll(".spoil").forEach((s) => s.querySelector(".spoil-btn").addEventListener("click", () => setSpoil(s, s.dataset.open !== "true")));
    const show = (slug) => {
      stopMini();
      panels.forEach((p) => { p.hidden = p.dataset.ds !== slug; });
      stabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.ds === slug)));
    };
    stabs.innerHTML = index.datasets.map((d) => `<button type="button" role="tab" data-ds="${esc(d.slug)}">${esc(d.name)}</button>`).join("");
    stabs.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => show(b.dataset.ds)));
    show(index.datasets[0].slug);
    box.querySelectorAll("a.more").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); listenView = "item"; goTo("listen", a.dataset.ds, a.dataset.lang);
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
  const LANG_ORDER = ["en", "zhs", "zht", "ko", "ja", "hi", "pt", "es", "de", "fr", "it", "ru"];
  const LANG_NAME = { en: "English", zhs: "Chinese (Simplified)", zht: "Chinese (Traditional)", ru: "Russian", ko: "Korean", ja: "Japanese", hi: "Hindi", pt: "Portuguese", es: "Spanish", de: "German", fr: "French", it: "Italian" };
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
      <tbody>${sortedModels("overall", val).map((m) => `<tr><th scope="row" class="model">${modelLink(m)}</th>${cols.map(([ds, metric], i) => cell(val(m, `${ds}|${metric}`), i % 2 ? "" : "gl")).join("")}</tr>`).join("")}</tbody>`;
  }
  function renderDetail() {
    const ds = $("lb-ds").value, metric = $("lb-metric").value, table = lb.scores[ds][metric];
    const have = new Set(Object.values(table).flatMap((r) => Object.keys(r)));
    const langs = LANG_ORDER.filter((l) => have.has(l));
    const cols = langs.length > 1 ? langs.concat(["average"]) : langs;
    const val = (m, col) => table[m]?.[col];
    $("lb-detail").innerHTML = `<caption class="sr">Per-language scores for the selected task and metric</caption>
      <thead><tr><th scope="col" class="model">Model</th>${cols.map((c) => sortHead("detail", c, c === "average" ? "Average" : `<abbr title="${LANG_NAME[c]}">${c}</abbr>`, c === "average" ? "gl" : "")).join("")}</tr></thead>
      <tbody>${sortedModels("detail", val).map((m) => `<tr><th scope="row" class="model">${modelLink(m)}</th>${cols.map((c) => cell(val(m, c), c === "average" ? "gl" : "")).join("")}</tr>`).join("")}</tbody>`;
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
    const ml = $("pop-model-list"); if (ml) ml.innerHTML = lb.models.map((m) => { const ic = MODEL_ICON.find(([re]) => re.test(m)); return `<li>${ic ? `<img src="figs/models/${ic[1]}.svg" alt="" width="18" height="18">` : ""}${modelLink(m)}</li>`; }).join("");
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
    $("links").innerHTML = LINKS.map(([name, href, ic]) => href
      ? `<a class="btn primary" href="${esc(href)}" target="_blank" rel="noopener">${icon(ic)}${esc(name)}</a>`
      : `<span class="btn off" title="link will be added at publication">${icon(ic)}${esc(name)} <small>soon</small></span>`).join("")
      + `<a class="btn" href="#tab=cite" data-tab="cite">${icon("BibTeX")}BibTeX</a>`;
    $("links").querySelector("[data-tab]").addEventListener("click", (e) => { e.preventDefault(); setTab("cite"); });
    $("bib-copy").addEventListener("click", async () => {
      const text = $("bib").textContent, b = $("bib-copy");
      try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; }
      catch (_) { const r = document.createRange(); r.selectNodeContents($("bib")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected: press Ctrl+C"; }
      setTimeout(() => { b.textContent = "Copy"; }, 2500);
    });
  }
  // ---- stat strip: each figure opens a floating breakdown. Hover previews, click or Enter pins,
  // Escape or a click elsewhere closes. One popover at a time.
  // ---- release switch: full benchmark or the Lite subset; fills the stat strip and its breakdowns
  const fmtN = (n) => n.toLocaleString("en-US");
  function barsHtml(title, rows) {
    const max = Math.max(...rows.map((r) => r[1]));
    return `<figcaption>${title}</figcaption><table class="barchart"><caption class="sr">${title}</caption>${rows.map(([n, v]) =>
      `<tr><th scope="row">${esc(n)}</th><td class="track"><span class="bar" style="width:${(v / max * 100).toFixed(1)}%"></span></td><td class="val">${fmtN(v)}</td></tr>`).join("")}</table>`;
  }
  function voicesHtml(rel) {
    const full = rel === "full", n = full ? 25 : 5;
    const person = `<svg viewBox="0 0 16 20" aria-hidden="true"><circle cx="8" cy="5" r="4"/><path d="M0 20v-2a8 8 0 0 1 16 0v2z"/></svg>`;
    // 25 figures per gender; the first five are the Lite voices
    const side = (g) => `<div class="vside ${g}"><p class="vcount"><b>${n}</b> ${g}</p><div class="vpeople">${
      Array.from({ length: 25 }, (_, i) => `<span class="${i < 5 ? "lite" : "rest"}">${person}</span>`).join("")}</div></div>`;
    return `<figcaption>Voices in each language</figcaption>
      <div class="vfig ${rel}" role="img" aria-label="${n} female and ${n} male voices per language">${side("female")}<span class="vplus">+</span>${side("male")}</div>
      <p class="poptext vsum"><b>${n * 2}</b> voices per language × <b>12</b> languages = <b>${n * 24}</b> voices</p>
      <p class="poptext vnote">${full ? "Solid figures are the 10 voices also in 3MSpeechBench-Lite." : "Faded figures are the 40 voices only in the full 3MSpeechBench."}</p>`;
  }
  let release = "full";
  function setRelease(rel) {
    release = rel;
    const R = RELEASES[rel];
    document.querySelectorAll(".release button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rel === rel)));
    $("num-items").textContent = fmtN(R.items); $("num-hours").textContent = fmtN(R.hours); $("num-voices").textContent = fmtN(R.voices);
    $("fig-items").innerHTML = barsHtml("Instances by dataset", R.byItems);
    $("fig-hours").innerHTML = barsHtml("Hours of speech by dataset", R.byHours)
      + (rel === "full" ? `<p class="poptext vnote">Russian counts its first 10 voices; the other 40 are still being synthesized.</p>` : "");
    $("fig-voices").innerHTML = voicesHtml(rel);
  }
  // A line that fills its column exactly: find the largest font size that fits (text width moves in
  // jumps, so search then step down), then spread the last pixels over the word gaps.
  function fitLine(q, max) {
    q.style.fontSize = ""; q.style.wordSpacing = "";
    if (window.matchMedia("(max-width: 760px)").matches) return;   // wraps at a fixed size on phones
    const box = q.parentElement.clientWidth, width = () => q.getBoundingClientRect().width;
    let lo = 10, hi = max;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; q.style.fontSize = mid + "px"; if (width() <= box) lo = mid; else hi = mid; }
    let size = Math.floor(lo * 10) / 10;
    q.style.fontSize = size + "px";
    for (let i = 0; i < 20 && width() > box; i++) { size = Math.round((size - 0.1) * 10) / 10; q.style.fontSize = size + "px"; }
    const gaps = (q.textContent.trim().match(/ /g) || []).length;
    if (gaps) q.style.wordSpacing = Math.max(0, (box - width()) / gaps - 0.01).toFixed(3) + "px";
  }
  function fitLede() { if ($("lede-q")) fitLine($("lede-q"), 60); if ($("fig1-cap")) fitLine($("fig1-cap"), 40); }
  // ---- C^qa worked example: ten speakers, click one to cycle its answer
  function initQaDemo() {
    const box = $("qa-spk");
    if (!box) return;
    let ans = "AAAAAAABBC".split("");
    const render = () => {
      box.innerHTML = ans.map((x, i) => `<button type="button" class="qa-b opt-${x}${x === "A" ? " ok" : ""}" data-i="${i}" aria-label="Speaker ${i + 1} answers ${x}; select to change"><span>S${i + 1}</span><b>${x}</b></button>`).join("");
      const n = {}; ans.forEach((x) => { n[x] = (n[x] || 0) + 1; });
      const ks = Object.keys(n).sort(), num = ks.reduce((s, k) => s + n[k] * (n[k] - 1), 0);
      $("qa-acc").textContent = (n.A || 0) * 10 + "%";
      $("qa-c").textContent = (num / 90 * 100).toFixed(1) + "%";
      $("qa-calc").innerHTML = `(${ks.map((k) => `${n[k]}·${n[k] - 1}`).join(" + ")}) / (10·9) = ${num} / 90`;
      document.querySelectorAll(".qa-presets button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === ans.join(""))));
    };
    box.addEventListener("click", (e) => {
      const b = e.target.closest(".qa-b"); if (!b) return;
      const i = +b.dataset.i; ans[i] = "ABCD"["ABCD".indexOf(ans[i]) + 1] || "A"; render();
      box.querySelector(`[data-i="${i}"]`).focus();
    });
    document.querySelectorAll(".qa-presets button").forEach((b) => b.addEventListener("click", () => { ans = b.dataset.p.split(""); render(); }));
    render();
  }
  // ---- findings: the headline stays; the numbers float in on hover, focus-click pins them
  function initFindings() {
    const list = $("findlist");
    if (!list) return;
    const btns = [...list.querySelectorAll(".find")];
    let pinned = null, timer = null;
    const open = (b) => btns.forEach((x) => { const on = x === b; x.setAttribute("aria-expanded", String(on)); x.nextElementSibling.hidden = !on; });
    const later = () => { if (!pinned) timer = setTimeout(() => open(null), 180); };
    const hoverable = window.matchMedia("(hover: hover)").matches;
    btns.forEach((b) => {
      b.addEventListener("click", () => { pinned = pinned === b ? null : b; open(pinned); });
      if (hoverable) {
        b.addEventListener("pointerenter", () => { clearTimeout(timer); if (!pinned) open(b); });
        b.addEventListener("pointerleave", later);
        b.nextElementSibling.addEventListener("pointerenter", () => clearTimeout(timer));
        b.nextElementSibling.addEventListener("pointerleave", later);
      }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && btns.some((x) => x.getAttribute("aria-expanded") === "true")) { const b = pinned; pinned = null; open(null); if (b) b.focus(); } });
    document.addEventListener("click", (e) => { if (pinned && !list.contains(e.target)) { pinned = null; open(null); } });
  }
  // ---- day / night switch: follows the system until the visitor chooses, then remembers the choice
  function initTheme() {
    const btn = $("theme-btn"), root = document.documentElement;
    if (!btn) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : mq.matches);
    const paint = () => { const d = isDark(); btn.classList.toggle("dark", d); $("theme-lab").textContent = d ? "Light" : "Dark"; btn.setAttribute("aria-label", `Switch to ${d ? "light" : "dark"} theme`); };
    btn.addEventListener("click", () => { const next = isDark() ? "light" : "dark"; root.dataset.theme = next; try { localStorage.setItem("theme", next); } catch (e) { /* stays for this visit */ } paint(); });
    mq.addEventListener("change", paint);
    paint();
  }
  // ---- leaderboard: the cell under the pointer inverts, its column is tinted
  function initBoardHover() {
    document.querySelectorAll("table.lb").forEach((tb) => {
      let col = -1;
      const mark = (i) => { if (i === col) return; col = i; tb.querySelectorAll("tbody td.colhi").forEach((c) => c.classList.remove("colhi")); if (i >= 0) tb.querySelectorAll("tbody tr").forEach((r) => { const c = r.cells[i]; if (c && c.classList.contains("num")) c.classList.add("colhi"); }); };
      tb.addEventListener("pointerover", (e) => { const td = e.target.closest("td.num"); mark(td ? td.cellIndex : -1); });
      tb.addEventListener("pointerleave", () => mark(-1));
    });
  }
  // ---- badge explanations: one floating card, shown on hover, keyboard focus or tap
  function initBadgeTips() {
    const card = document.createElement("div");
    card.className = "tipcard"; card.setAttribute("role", "tooltip"); card.hidden = true;
    document.body.appendChild(card);
    let cur = null;
    const show = (b) => {
      cur = b;
      card.innerHTML = `<b>${esc(b.dataset.tipH)}</b><p>${esc(b.dataset.tip)}</p>${b.dataset.tipD ? `<p class="d">${esc(b.dataset.tipD)}</p>` : ""}`;
      card.hidden = false;
      const r = b.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, vw = document.documentElement.clientWidth;
      const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
      const above = r.top - h - 10 >= 8;
      card.style.left = left + "px";
      card.style.top = (above ? r.top - h - 10 : r.bottom + 10) + "px";
    };
    const hide = () => { cur = null; card.hidden = true; };
    const at = (e) => (e.target.closest ? e.target.closest(".badge[data-tip]") : null);
    document.addEventListener("pointerover", (e) => { const b = at(e); if (b) show(b); else if (cur && e.pointerType === "mouse") hide(); });
    document.addEventListener("focusin", (e) => { const b = at(e); if (b) show(b); });
    document.addEventListener("focusout", hide);
    document.addEventListener("click", (e) => { const b = at(e); if (b) show(b); else hide(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
    window.addEventListener("scroll", () => { if (cur) show(cur); }, { passive: true });   // follow the badge
  }
  function initStats() {
    initBadgeTips();
    initTheme();
    initBoardHover();
    initQaDemo();
    initFindings();
    document.querySelectorAll(".release button").forEach((b) => b.addEventListener("click", () => setRelease(b.dataset.rel)));
    setRelease("full");
    fitLede();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitLede);
    window.addEventListener("load", fitLede);
    // the script face can arrive after the first fit; refit whenever the question's own width drifts from the column
    if (document.fonts && document.fonts.load) document.fonts.load('italic 600 30px "Newsreader"').then(fitLede).catch(() => {});
    if (window.ResizeObserver) {
      const q = $("lede-q");
      new ResizeObserver(() => {
        if (window.matchMedia("(max-width: 760px)").matches) return;
        if (Math.abs(q.getBoundingClientRect().width - q.parentElement.clientWidth) > 1.5) fitLede();
      }).observe(q);
    }
    window.addEventListener("resize", fitLede);
    const wrap = $("statwrap");
    if (!wrap) return;
    const stats = [...wrap.querySelectorAll(".stat")];
    let pinned = null, timer = null;
    const pop = (b) => $("pop-" + b.dataset.pop);
    const place = (b) => {
      const p = pop(b), W = wrap.clientWidth, w = Math.min(W, 460);
      p.style.width = w + "px";
      p.style.left = Math.max(0, Math.min(b.offsetLeft, W - w)) + "px";
      const line = wrap.querySelector(".statline");
      p.style.top = (line.offsetTop + line.offsetHeight + 8) + "px";
    };
    const open = (b) => {
      stats.forEach((x) => { const on = x === b; x.setAttribute("aria-expanded", String(on)); pop(x).hidden = !on; });
      if (b) place(b);
    };
    const hoverable = window.matchMedia("(hover: hover)").matches;
    stats.forEach((b) => {
      b.addEventListener("click", () => { pinned = pinned === b ? null : b; open(pinned); });
      if (hoverable) {
        b.addEventListener("pointerenter", () => { clearTimeout(timer); if (!pinned) open(b); });
        b.addEventListener("pointerleave", () => { if (!pinned) timer = setTimeout(() => open(null), 180); });
        pop(b).addEventListener("pointerenter", () => clearTimeout(timer));
        pop(b).addEventListener("pointerleave", () => { if (!pinned) timer = setTimeout(() => open(null), 180); });
      }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (pinned || stats.some((s) => s.getAttribute("aria-expanded") === "true"))) { const b = pinned; pinned = null; open(null); if (b) b.focus(); } });
    document.addEventListener("click", (e) => { if (pinned && !wrap.contains(e.target)) { pinned = null; open(null); } });
    window.addEventListener("resize", () => { const b = stats.find((s) => s.getAttribute("aria-expanded") === "true"); if (b) place(b); });
    $("pop-board-link").addEventListener("click", (e) => { e.preventDefault(); pinned = null; open(null); setTab("board"); window.scrollTo({ top: 0 }); });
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
    initStats();
    initBoard().catch((e) => { $("lb-overall").innerHTML = `<caption class="empty">Could not load the leaderboard: ${esc(e)}</caption>`; });
    renderRules();
    renderSamples().catch((e) => { const b = $("samples"); if (b) b.innerHTML = `<p class="empty">${esc(e)}</p>`; });
    $("gen").textContent = index.generated_at;
    const langs = new Set(), spks = new Set();
    let clips = 0, qs = 0;
    index.datasets.forEach((d) => d.languages.forEach((l) => {
      langs.add(`${d.slug}/${l.code}`); spks.add(`${d.slug}/${l.code}`); clips += l.n_clips; qs += l.n_questions;
    }));
    $("stats").innerHTML = `Every item exists in ten voices per language. This page plays <b>${qs}</b> items from `
      + `<b>${langs.size}</b> dataset and language pairs, <b>${clips}</b> recordings in all.`;
    const want = readHash();
    if (want.tab && document.querySelector(`#tabs button[data-tab="${CSS.escape(want.tab)}"]`)) tab = want.tab;
    listenView = want.view;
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
  document.querySelectorAll("#viewseg button").forEach((b) => b.addEventListener("click", () => { listenView = b.dataset.view; render(); }));
  // the two views point at each other: a voice opens its speaker, an item title opens the item in every voice
  view.addEventListener("click", (e) => {
    const j = e.target.closest("button.jump");
    if (!j) return;
    if (j.dataset.spk) { listenView = "speaker"; selSpk.value = j.dataset.spk; render(); window.scrollTo({ top: 0 }); }
    else { listenView = "item"; render(); const q = $("q-" + j.dataset.q); if (q) q.scrollIntoView({ block: "start" }); }
  });
  start().catch((e) => { view.innerHTML = `<p class="empty">Failed to load manifest: ${esc(e)}</p>`; });
})();
