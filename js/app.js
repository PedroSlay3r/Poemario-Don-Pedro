// ============================================================================
// // DON PEDRO — MOTOR INTERACTIVO DEL POEMARIO Y PORTAFOLIO WEB
// ============================================================================

(function () {
  "use strict";

  const PROFILE = window.DON_PEDRO_PROFILE;
  const ALL_POEMS = [...(window.POEMS_PART_1 || []), ...(window.POEMS_PART_2 || [])].map((poem, index) => {
    const writtenYear = extractWrittenYear(poem.writtenAt, poem.publishedDate);
    const writtenSortKey = parseWrittenTimestamp(poem.writtenAt, index);
    return {
      ...poem,
      catalogNumber: ALL_POEMS_LEN() - index, // #77 el más reciente, #01 el primero publicado
      orderIndex: index,
      writtenYear,
      writtenSortKey,
      normalizedSearch: normalizeText(
        [poem.title, poem.fullText, poem.category, poem.authorNote || "", poem.musicTag || "", poem.writtenAt || ""].join(" ")
      )
    };
  });

  function ALL_POEMS_LEN() {
    return (window.POEMS_PART_1 ? window.POEMS_PART_1.length : 0) + (window.POEMS_PART_2 ? window.POEMS_PART_2.length : 0);
  }

  // Estado reactivo de la aplicación
  const state = {
    theme: localStorage.getItem("donpedro_theme") || "cosmos",
    search: "",
    category: "Todas",
    era: "all",
    onlyMusic: false,
    onlyNotes: false,
    onlySaved: false,
    includeAdult: true,
    constellationId: null,
    lexiconWord: null,
    sortBy: "newest",
    viewMode: "grid",
    savedIds: new Set(JSON.parse(localStorage.getItem("donpedro_saved_poems") || "[]")),
    filteredPoems: [],
    currentModalPoemId: null,
    readerFontSize: 1.14,
    readerCentered: false,
    showMetrics: false,
    heroQuoteIndex: 0,
    jukeboxIndex: 0,
    ambientPlaying: false
  };

  const MUSICAL_POEMS = ALL_POEMS.filter((p) => Boolean(p.youtubeId));
  const IS_FILE_PROTOCOL = window.location.protocol === "file:";

  // ==========================================================================
  // UTILIDADES DE TEXTO, FECHAS Y MÉTRICA ESPAÑOLA
  // ==========================================================================
  function normalizeText(str) {
    return (str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTitleHtml(title) {
    const clean = escapeHtml(title);
    if (clean.startsWith("// ")) {
      return `<span class="slash">//</span> ${clean.slice(3)}`;
    }
    return clean;
  }

  function extractWrittenYear(writtenAt, publishedDate) {
    const matchW = (writtenAt || "").match(/202[4-9]/);
    if (matchW) return matchW[0];
    const matchP = (publishedDate || "").match(/202[4-9]/);
    return matchP ? matchP[0] : "2026";
  }

  function parseWrittenTimestamp(writtenAt, fallbackIndex) {
    if (!writtenAt) return 20260000 - fallbackIndex;
    const months = {
      january: 1, enero: 1,
      february: 2, febrero: 2,
      march: 3, marzo: 3,
      april: 4, abril: 4,
      may: 5, mayo: 5,
      june: 6, junio: 6,
      july: 7, julio: 7,
      august: 8, agosto: 8,
      september: 9, septiembre: 9,
      october: 10, octubre: 10,
      november: 11, noviembre: 11,
      december: 12, diciembre: 12
    };
    const lower = normalizeText(writtenAt);
    let m = 6;
    for (const [name, num] of Object.entries(months)) {
      if (lower.includes(name)) {
        m = num;
        break;
      }
    }
    const yearMatch = lower.match(/(202[4-9])/);
    const year = yearMatch ? parseInt(yearMatch[1], 10) : 2025;
    const dayMatch = lower.match(/\b([0-3]?\d)\b/);
    const day = dayMatch ? parseInt(dayMatch[1], 10) : 15;
    return year * 10000 + m * 100 + day;
  }

  // Conteo aproximado de sílabas poéticas en español (con sinalefa y ley del acento final)
  function countPoeticSyllables(rawLine) {
    const cleaned = rawLine
      .replace(/^\[[IVXLC]+\]$/i, "")
      .replace(/^–.*–$/, "")
      .replace(/^~$/, "")
      .replace(/[«»"“”¿?¡!.,;:()—–\-…]/g, " ")
      .trim();

    if (!cleaned) return null;
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (!words.length) return null;

    let total = 0;
    const wordInfos = words.map((w) => analyzeSpanishWord(w));
    for (let i = 0; i < wordInfos.length; i++) {
      total += wordInfos[i].syllables;
      if (i < wordInfos.length - 1 && wordInfos[i].endsWithVowel && wordInfos[i + 1].startsWithVowelSound) {
        total -= 1; // Sinalefa
      }
    }

    // Ley del acento final sobre la última palabra
    const last = wordInfos[wordInfos.length - 1];
    total += last.accentDelta;
    return Math.max(1, total);
  }

  function analyzeSpanishWord(word) {
    const w = word.toLowerCase();
    // Proteger u muda en gue, gui, que, qui
    const phonetic = w
      .replace(/qu([eéií])/g, "k$1")
      .replace(/gu([eéií])/g, "g$1")
      .replace(/y$/g, "i");

    const strong = "aeoáéóíú";
    const weak = "iuü";
    const allVowels = strong + weak;

    const groups = [];
    let i = 0;
    while (i < phonetic.length) {
      const ch = phonetic[i];
      if (allVowels.includes(ch)) {
        let cluster = ch;
        while (i + 1 < phonetic.length) {
          const next = phonetic[i + 1];
          const prevChar = cluster[cluster.length - 1];
          // Dos vocales fuertes (incluyendo í, ú tónicas) forman hiato
          if (strong.includes(prevChar) && strong.includes(next)) {
            break;
          }
          if (allVowels.includes(next)) {
            cluster += next;
            i++;
          } else {
            break;
          }
        }
        groups.push(cluster);
      }
      i++;
    }

    const syllables = Math.max(1, groups.length);
    const startsWithVowelSound = /^(h?[aeiouáéíóúü]|y[aeiouáéíóú]?)/.test(w);
    const endsWithVowel = /[aeiouáéíóúüy]$/.test(w);

    // Determinar acento prosódico (aguda +1, llana 0, esdrújula -1)
    let accentDelta = 0;
    if (syllables === 1) {
      accentDelta = 1; // Monosílabo cuenta como aguda al final de verso
    } else {
      let stressedFromEnd = null;
      for (let idx = 0; idx < groups.length; idx++) {
        if (/[áéíóú]/.test(groups[idx])) {
          stressedFromEnd = groups.length - 1 - idx;
          break;
        }
      }
      if (stressedFromEnd === null) {
        // Regla general sin tilde: vocal, n o s -> llana; otra consonante -> aguda
        stressedFromEnd = /[aeiouns]$/.test(phonetic) ? 1 : 0;
      }
      if (stressedFromEnd === 0) accentDelta = 1;
      else if (stressedFromEnd >= 2) accentDelta = -1;
    }

    return { syllables, startsWithVowelSound, endsWithVowel, accentDelta };
  }

  // ==========================================================================
  // TEMA VISUAL & CANVAS ATMOSFÉRICO (COSMOS / LLUVIA / SOL DE ICA)
  // ==========================================================================
  let redrawCanvasOnce = null;

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("donpedro_theme", theme);
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-set-theme") === theme);
    });
    if (typeof redrawCanvasOnce === "function") {
      redrawCanvasOnce();
    }
  }

  function initAtmosphereCanvas() {
    const canvas = document.getElementById("atmosphere-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.6 + 0.4,
      alpha: Math.random() * 0.7 + 0.2,
      speed: Math.random() * 0.35 + 0.08,
      rainLen: Math.random() * 14 + 8
    }));

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      const theme = state.theme;

      for (const p of particles) {
        if (theme === "lluvia") {
          ctx.strokeStyle = `rgba(147, 197, 253, ${p.alpha * 0.32})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2, p.y + p.rainLen);
          ctx.stroke();
          if (!reducedMotion) {
            p.y += p.speed * 13;
            p.x -= 0.4;
            if (p.y > height) {
              p.y = -20;
              p.x = Math.random() * width;
            }
          }
        } else if (theme === "pergamino") {
          ctx.fillStyle = `rgba(180, 120, 40, ${p.alpha * 0.16})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.3, 0, Math.PI * 2);
          ctx.fill();
          if (!reducedMotion) {
            p.y -= p.speed * 0.4;
            if (p.y < 0) p.y = height;
          }
        } else {
          // Noche Lunar & Estrellas
          ctx.fillStyle = `rgba(235, 225, 255, ${p.alpha * 0.55})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          if (!reducedMotion) {
            p.alpha += (Math.random() - 0.5) * 0.03;
            p.alpha = Math.max(0.15, Math.min(0.85, p.alpha));
          }
        }
      }

      if (!reducedMotion) {
        requestAnimationFrame(drawFrame);
      }
    }

    redrawCanvasOnce = () => {
      if (reducedMotion) drawFrame();
    };

    drawFrame();
  }

  function downloadFullManuscript() {
    const chronological = [...ALL_POEMS].sort((a, b) => b.orderIndex - a.orderIndex);
    const header = [
      "# // DON PEDRO — ANTOLOGÍA POÉTICA COMPLETA (77 OBRAS)",
      "**Autor:** Don Pedro",
      "**Epígrafe:** «Entendemos que vivir… es Ser Recuerdo.»",
      "**Origen:** Ica · Perú (2024 – 2026)",
      "",
      "---",
      ""
    ].join("\n");

    const body = chronological
      .map((p, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const parts = [
          `## ${num}. ${p.title}`,
          `- **Categoría:** ${p.category}${p.is18Plus ? " (+18)" : ""}`,
          `- **Escrito:** ${p.writtenAt || "Sin registro horario"}`,
          `- **Publicado:** ${p.publishedDate}`,
          p.youtubeId ? `- **Canción asociada:** https://www.youtube.com/watch?v=${p.youtubeId}` : null,
          "",
          p.fullText,
          p.authorNote ? `\n> *Nota del autor:* ${p.authorNote}` : null,
          "\n---\n"
        ].filter((x) => x !== null);
        return parts.join("\n");
      })
      .join("\n");

    const blob = new Blob([header + body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Don_Pedro_Poemario_Completo_77_Obras.md";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Manuscrito completo (77 obras) descargado");
  }

  // ==========================================================================
  // SINTETIZADOR AMBIENTAL WEB AUDIO (LLUVIA SUAVE + PIANO CONTEMPLATIVO)
  // ==========================================================================
  let audioCtx = null;
  let rainGain = null;
  let chordInterval = null;

  function toggleAmbientAudio() {
    const btn = document.getElementById("btn-ambient-audio");
    const label = document.getElementById("ambient-label");

    if (state.ambientPlaying) {
      state.ambientPlaying = false;
      if (rainGain && audioCtx) {
        rainGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3);
      }
      if (chordInterval) {
        clearInterval(chordInterval);
        chordInterval = null;
      }
      btn.classList.remove("playing");
      label.textContent = "Ambiente";
      showToast("Sonido ambiental en pausa");
      return;
    }

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
        // Ruido rosa filtrado suave (lluvia nocturna)
        const bufferSize = audioCtx.sampleRate * 2;
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
        }
        const whiteNoise = audioCtx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 780;

        rainGain = audioCtx.createGain();
        rainGain.gain.value = 0.01;

        whiteNoise.connect(filter);
        filter.connect(rainGain);
        rainGain.connect(audioCtx.destination);
        whiteNoise.start(0);
      }

      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      rainGain.gain.setTargetAtTime(0.18, audioCtx.currentTime, 0.8);
      state.ambientPlaying = true;
      btn.classList.add("playing");
      label.textContent = "Piano & Lluvia";

      // Arpegios suaves estilo Yiruma (Am - F - C - G)
      const progressions = [
        [220.0, 261.63, 329.63, 440.0],
        [174.61, 220.0, 261.63, 349.23],
        [261.63, 329.63, 392.0, 523.25],
        [196.0, 246.94, 293.66, 392.0]
      ];
      let step = 0;

      const playSoftChord = () => {
        if (!state.ambientPlaying || !audioCtx) return;
        const notes = progressions[step % progressions.length];
        step++;
        notes.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const noteGain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          const start = audioCtx.currentTime + idx * 0.42;
          noteGain.gain.setValueAtTime(0.0001, start);
          noteGain.gain.linearRampToValueAtTime(0.028, start + 0.15);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, start + 3.1);
          osc.connect(noteGain);
          noteGain.connect(audioCtx.destination);
          osc.start(start);
          osc.stop(start + 3.2);
        });
      };

      playSoftChord();
      chordInterval = setInterval(playSoftChord, 4200);
      showToast("Ambiente activado: lluvia nocturna y piano suave");
    } catch (err) {
      showToast("Tu navegador bloqueó el audio automático");
    }
  }

  // ==========================================================================
  // HERO: CITAS ROTATIVAS & ORÁCULO EMOCIONAL
  // ==========================================================================
  function renderHeroQuote() {
    const item = PROFILE.heroQuotes[state.heroQuoteIndex];
    const verseEl = document.getElementById("hero-quote-text");
    const srcBtn = document.getElementById("hero-quote-source");
    if (!item || !verseEl || !srcBtn) return;

    verseEl.textContent = `«${item.verse}»`;
    srcBtn.textContent = `${item.poemTitle} ↗`;
    srcBtn.setAttribute("data-poem-id", String(item.poemId));
  }

  function openOracleRecommendation(mood) {
    const pools = {
      calma: [846330, 840101, 849149, 845938, 840250],
      filosofia: [849397, 846482, 845508, 839346, 844968],
      nostalgia: [847186, 845802, 796416, 842913, 846918],
      impulso: [843054, 843710, 844011, 848353, 846639],
      amor: [845376, 847610, 843182, 847766, 840981],
      sorpresa: [795634, 844685, 808443, 847339, 841811]
    };
    const ids = pools[mood] || ALL_POEMS.map((p) => p.id);
    const chosenId = ids[Math.floor(Math.random() * ids.length)];
    openPoemModal(chosenId);
  }

  // ==========================================================================
  // SECCIÓN 1: CONSTELACIONES TEMÁTICAS
  // ==========================================================================
  function renderConstellations() {
    const grid = document.getElementById("constellations-grid");
    if (!grid) return;

    grid.innerHTML = PROFILE.constellations
      .map((c) => {
        const samplePoems = c.poemIds
          .slice(0, 3)
          .map((id) => ALL_POEMS.find((p) => p.id === id))
          .filter(Boolean);

        return `
          <article class="constellation-card glass-panel">
            <div>
              <div class="constellation-icon" aria-hidden="true">${c.icon}</div>
              <h3>${escapeHtml(c.title)}</h3>
              <p class="constellation-sub">${escapeHtml(c.subtitle)}</p>
              <p class="constellation-desc">${escapeHtml(c.description)}</p>
            </div>
            <div>
              <div class="constellation-samples" style="margin-bottom:0.85rem;">
                ${samplePoems
                  .map(
                    (sp) =>
                      `<button type="button" class="sample-pill" data-open-poem="${sp.id}">${escapeHtml(sp.title)}</button>`
                  )
                  .join("")}
              </div>
              <button type="button" class="constellation-btn" data-select-constellation="${c.id}">
                Explorar constelación (${c.poemIds.length} poemas) →
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // SECCIÓN 2: ANTOLOGÍA COMPLETA (FILTROS, BÚSQUEDA Y RENDERIZADO)
  // ==========================================================================
  function getCategoryGroup(cat) {
    if (cat === "Espiritual" || cat === "Religioso") return "Espiritual & Religioso";
    if (["Reflexión", "Carta", "Triste", "Amor", "Naturaleza"].includes(cat)) return cat;
    return "Otros";
  }

  function renderCategoryChips() {
    const wrap = document.getElementById("category-chips");
    if (!wrap) return;

    const order = ["Todas", "Reflexión", "Carta", "Triste", "Amor", "Naturaleza", "Espiritual & Religioso", "Otros"];
    const counts = { Todas: ALL_POEMS.length };
    ALL_POEMS.forEach((p) => {
      const g = getCategoryGroup(p.category);
      counts[g] = (counts[g] || 0) + 1;
    });

    wrap.innerHTML = order
      .map((cat) => {
        const active = state.category === cat ? "active" : "";
        return `<button type="button" class="cat-chip ${active}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${counts[cat] || 0})</button>`;
      })
      .join("");
  }

  function computeFilteredPoems() {
    const q = normalizeText(state.search.trim());
    let list = ALL_POEMS.filter((p) => {
      if (!state.includeAdult && p.is18Plus) return false;
      if (state.onlyMusic && !p.youtubeId) return false;
      if (state.onlyNotes && !p.authorNote) return false;
      if (state.onlySaved && !state.savedIds.has(p.id)) return false;

      if (state.constellationId) {
        const c = PROFILE.constellations.find((item) => item.id === state.constellationId);
        if (c && !c.poemIds.includes(p.id)) return false;
      }

      if (state.lexiconWord) {
        const regex = new RegExp(`\\b${state.lexiconWord}`, "i");
        if (!regex.test(p.normalizedSearch)) return false;
      }

      if (state.category !== "Todas" && getCategoryGroup(p.category) !== state.category) {
        return false;
      }

      if (state.era !== "all" && p.writtenYear !== state.era) {
        return false;
      }

      if (q && !p.normalizedSearch.includes(q)) {
        return false;
      }

      return true;
    });

    // Ordenamiento
    list = [...list];
    switch (state.sortBy) {
      case "oldest":
        list.sort((a, b) => b.orderIndex - a.orderIndex);
        break;
      case "written-asc":
        list.sort((a, b) => a.writtenSortKey - b.writtenSortKey);
        break;
      case "written-desc":
        list.sort((a, b) => b.writtenSortKey - a.writtenSortKey);
        break;
      case "popular":
        list.sort((a, b) => b.views + b.favoritesCount * 3 - (a.views + a.favoritesCount * 3));
        break;
      case "title":
        list.sort((a, b) => a.title.localeCompare(b.title, "es"));
        break;
      case "newest":
      default:
        list.sort((a, b) => a.orderIndex - b.orderIndex);
        break;
    }

    state.filteredPoems = list;
    return list;
  }

  function renderPoems() {
    const list = computeFilteredPoems();
    const container = document.getElementById("poems-container");
    const summary = document.getElementById("results-summary");
    const resetBtn = document.getElementById("btn-reset-filters");
    const banner = document.getElementById("active-constellation-banner");
    const bannerText = document.getElementById("active-banner-text");
    const savedCountEl = document.getElementById("saved-count");

    if (savedCountEl) savedCountEl.textContent = String(state.savedIds.size);
    if (summary) summary.textContent = `Mostrando ${list.length} de ${ALL_POEMS.length} poemas`;

    const hasFilters =
      state.search.trim() !== "" ||
      state.category !== "Todas" ||
      state.era !== "all" ||
      state.onlyMusic ||
      state.onlyNotes ||
      state.onlySaved ||
      !state.includeAdult ||
      Boolean(state.constellationId) ||
      Boolean(state.lexiconWord);

    if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilters);

    if (banner && bannerText) {
      if (state.constellationId) {
        const c = PROFILE.constellations.find((item) => item.id === state.constellationId);
        banner.classList.remove("hidden");
        bannerText.innerHTML = `<strong>${c ? escapeHtml(c.icon + " " + c.title) : ""}</strong> — ${c ? escapeHtml(c.subtitle) : ""}`;
      } else if (state.lexiconWord) {
        banner.classList.remove("hidden");
        bannerText.innerHTML = `Filtrando poemas que contienen el motivo: <strong>«${escapeHtml(state.lexiconWord)}»</strong>`;
      } else {
        banner.classList.add("hidden");
      }
    }

    if (!container) return;

    if (!list.length) {
      container.className = "poems-grid";
      container.innerHTML = `
        <div class="glass-panel" style="grid-column: 1 / -1; padding: 2.2rem; text-align: center;">
          <p style="margin:0 0 0.8rem; font-size:1.05rem;">No se encontraron poemas con esa combinación de filtros.</p>
          <button type="button" class="btn btn-glass" id="btn-empty-reset">Mostrar los 77 poemas</button>
        </div>
      `;
      const emptyBtn = document.getElementById("btn-empty-reset");
      if (emptyBtn) emptyBtn.addEventListener("click", resetAllFilters);
      return;
    }

    if (state.viewMode === "index") {
      container.className = "poems-book-index";
      container.innerHTML = list
        .map((p) => {
          const num = String(p.catalogNumber).padStart(2, "0");
          const saved = state.savedIds.has(p.id);
          return `
            <article class="book-row glass-panel" data-open-poem="${p.id}">
              <span class="poem-num">#${num}</span>
              <div>
                <div class="book-row-title">${formatTitleHtml(p.title)}</div>
                <span class="mono-small">Escrito: ${escapeHtml(p.writtenAt || p.publishedDate)}</span>
              </div>
              <div class="poem-badges-right">
                ${p.youtubeId ? `<span class="mini-icon-badge" title="Incluye canción">♪</span>` : ""}
                ${p.authorNote ? `<span class="mini-icon-badge" title="Nota del autor">✎</span>` : ""}
                ${p.is18Plus ? `<span class="adult-badge">+18</span>` : ""}
                <span class="cat-badge">${escapeHtml(p.category)}</span>
              </div>
              <button type="button" class="save-heart-btn ${saved ? "saved" : ""}" data-save-poem="${p.id}" title="Guardar poema">
                ${saved ? "♥" : "♡"}
              </button>
            </article>
          `;
        })
        .join("");
      return;
    }

    container.className = "poems-grid";
    container.innerHTML = list
      .map((p) => {
        const num = String(p.catalogNumber).padStart(2, "0");
        const excerpt = p.fullText
          .split("\n")
          .filter((line) => line.trim() && !/^\[[IVX]+\]$/.test(line.trim()))
          .slice(0, 4)
          .join("\n");
        const saved = state.savedIds.has(p.id);

        return `
          <article class="poem-card glass-panel" data-open-poem="${p.id}">
            <div>
              <div class="poem-card-top">
                <span class="poem-num">#${num} · ${escapeHtml(p.writtenYear)}</span>
                <div class="poem-badges-right">
                  ${p.youtubeId ? `<span class="mini-icon-badge" title="Con canción en YouTube">♪</span>` : ""}
                  ${p.authorNote ? `<span class="mini-icon-badge" title="Con nota del autor">✎</span>` : ""}
                  ${p.is18Plus ? `<span class="adult-badge">+18</span>` : ""}
                  <span class="cat-badge">${escapeHtml(p.category)}</span>
                </div>
              </div>
              <h3 class="poem-card-title">${formatTitleHtml(p.title)}</h3>
              <p class="poem-card-excerpt">${escapeHtml(excerpt)}</p>
            </div>

            <div class="poem-card-footer">
              <span>${escapeHtml(p.writtenAt || p.publishedDate)}</span>
              <div style="display:inline-flex; align-items:center; gap:0.55rem;">
                <span title="Lecturas y favoritos">👁 ${p.views} · ★ ${p.favoritesCount}</span>
                <button type="button" class="save-heart-btn ${saved ? "saved" : ""}" data-save-poem="${p.id}" aria-label="Guardar en favoritos">
                  ${saved ? "♥" : "♡"}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function resetAllFilters() {
    state.search = "";
    state.category = "Todas";
    state.era = "all";
    state.onlyMusic = false;
    state.onlyNotes = false;
    state.onlySaved = false;
    state.includeAdult = true;
    state.constellationId = null;
    state.lexiconWord = null;

    const searchInput = document.getElementById("search-input");
    if (searchInput) searchInput.value = "";
    document.getElementById("btn-clear-search")?.classList.add("hidden");
    document.getElementById("filter-music").checked = false;
    document.getElementById("filter-notes").checked = false;
    document.getElementById("filter-saved").checked = false;
    document.getElementById("filter-adult").checked = true;

    document.querySelectorAll(".era-chip").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-era") === "all");
    });

    renderCategoryChips();
    renderPoems();
  }

  function toggleSavePoem(poemId) {
    if (state.savedIds.has(poemId)) {
      state.savedIds.delete(poemId);
      showToast("Poema retirado de tus guardados");
    } else {
      state.savedIds.add(poemId);
      showToast("Poema guardado en tu colección local ♥");
    }
    localStorage.setItem("donpedro_saved_poems", JSON.stringify([...state.savedIds]));
    renderPoems();
    updateModalSaveButton();
  }

  // ==========================================================================
  // MOTOR MUSICAL ANTI-ERROR 153 (JSONP AUDIO STREAM + YOUTUBE + MINI-POPUP)
  // ==========================================================================
  const trackMetaCache = new Map(
    Object.entries(JSON.parse(localStorage.getItem("donpedro_track_cache_v1") || "{}"))
  );
  const pendingLookups = new Map();
  let jsonpCounter = 0;
  let inlinePlayerAudio = null;
  let activeAudioTickHandler = null;

  function saveTrackCache() {
    try {
      const obj = {};
      trackMetaCache.forEach((val, key) => {
        obj[key] = val;
      });
      localStorage.setItem("donpedro_track_cache_v1", JSON.stringify(obj));
    } catch (_) {
      // Ignorar cuota llena
    }
  }

  function jsonpRequest(url, timeoutMs = 4800) {
    return new Promise((resolve, reject) => {
      const cbName = `__dpJsonp_${Date.now()}_${++jsonpCounter}`;
      const script = document.createElement("script");
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        try {
          delete window[cbName];
        } catch (_) {
          window[cbName] = undefined;
        }
        if (script.parentNode) script.parentNode.removeChild(script);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("timeout"));
      }, timeoutMs);

      window[cbName] = (data) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("script_error"));
      };

      const sep = url.includes("?") ? "&" : "?";
      script.src = `${url}${sep}callback=${cbName}`;
      document.head.appendChild(script);
    });
  }

  function cleanSongQuery(rawTitle, rawAuthor) {
    const cleanTitle = (rawTitle || "")
      .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
      .replace(/\b(official|video|oficial|music|lyrics?|letra|audio|hd|4k|hq|remastered|live|sub\.?\s*espa[ñn]ol|traducid[ao]|espa[ñn]ol|ingles|visualizer|full|version)\b/gi, " ")
      .replace(/[|•"“”«»~_]/g, " ")
      .replace(/\s*-\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const cleanAuthor = (rawAuthor || "")
      .replace(/\b(vevo|topic|official|canal|channel|music)\b/gi, " ")
      .replace(/[-|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return { cleanTitle, cleanAuthor };
  }

  function resolveTrackInfo(youtubeId) {
    if (!youtubeId) return Promise.resolve(null);
    if (trackMetaCache.has(youtubeId)) {
      return Promise.resolve(trackMetaCache.get(youtubeId));
    }
    if (pendingLookups.has(youtubeId)) {
      return pendingLookups.get(youtubeId);
    }

    const thumbFallback = `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
    const promise = (async () => {
      let ytTitle = "";
      let ytAuthor = "";
      try {
        const noembed = await jsonpRequest(
          `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}`
        );
        if (noembed && noembed.title) {
          ytTitle = noembed.title;
          ytAuthor = noembed.author_name || "";
        }
      } catch (_) {
        // Continúa si falla noembed
      }

      const { cleanTitle, cleanAuthor } = cleanSongQuery(ytTitle, ytAuthor);
      let previewUrl = null;
      let trackName = ytTitle || "Canción del poema";
      let artistName = ytAuthor || "Banda sonora elegida por Don Pedro";
      let artwork = thumbFallback;

      const queries = [];
      if (cleanTitle) queries.push(cleanTitle);
      if (cleanTitle && cleanAuthor && ! normalizeText(cleanTitle).includes(normalizeText(cleanAuthor))) {
        queries.push(`${cleanAuthor} ${cleanTitle.split(" ").slice(0, 5).join(" ")}`);
      }

      for (const q of queries) {
        try {
          const itunes = await jsonpRequest(
            `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=5`
          );
          const match = (itunes && itunes.results || []).find((r) => Boolean(r.previewUrl));
          if (match) {
            previewUrl = match.previewUrl;
            trackName = ytTitle || match.trackName || trackName;
            artistName = match.artistName || ytAuthor || artistName;
            artwork = (match.artworkUrl100 || "").replace("100x100bb", "300x300bb") || thumbFallback;
            break;
          }
        } catch (_) {
          // Siguiente intento
        }
      }

      const info = { youtubeId, title: trackName, artist: artistName, artwork, previewUrl };
      trackMetaCache.set(youtubeId, info);
      saveTrackCache();
      pendingLookups.delete(youtubeId);
      return info;
    })();

    pendingLookups.set(youtubeId, promise);
    return promise;
  }

  function stopInlineAudioPlayer() {
    if (inlinePlayerAudio) {
      inlinePlayerAudio.pause();
      if (activeAudioTickHandler) {
        inlinePlayerAudio.removeEventListener("timeupdate", activeAudioTickHandler);
        activeAudioTickHandler = null;
      }
    }
  }

  function formatSeconds(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function openYoutubeMiniPopup(youtubeId) {
    stopInlineAudioPlayer();
    const url = `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
    const w = 480;
    const h = 320;
    const left = Math.max(20, window.screen.availWidth - w - 40);
    const top = Math.max(40, window.screen.availHeight - h - 80);
    const win = window.open(
      url,
      "DonPedroMiniPlayer",
      `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes`
    );
    if (win) win.focus();
    return Boolean(win);
  }

  function buildOfficialYoutubeEmbedHtml(youtubeId, title, autoPlay) {
    const ap = autoPlay ? "1" : "0";
    return `
      <div class="yt-embed-wrapper">
        <iframe
          src="https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=${ap}&rel=0"
          title="Canción para ${escapeHtml(title)}"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
        ></iframe>
        <div class="yt-fallback-strip">
          <span>¿Restringido por el autor en web?</span>
          <div style="display:flex; gap:0.4rem;">
            <button type="button" class="deck-mini-btn" data-force-audio="${escapeHtml(youtubeId)}">♪ Modo Audio Directo</button>
            <button type="button" class="deck-mini-btn" data-popup-yt="${escapeHtml(youtubeId)}">🗗 Mini-Ventana</button>
          </div>
        </div>
      </div>
    `;
  }

  function mountInlineAudioDeck(container, youtubeId, poemTitle) {
    if (!container) return;
    stopInlineAudioPlayer();

    if (!inlinePlayerAudio) {
      inlinePlayerAudio = new Audio();
      inlinePlayerAudio.preload = "auto";
    }
    inlinePlayerAudio.loop = true;
    // Desbloquear gesto de usuario inmediatamente
    inlinePlayerAudio.load();

    const cached = trackMetaCache.get(youtubeId);
    // Si ya sabemos de antemano que este video no tiene stream en catálogo musical, abrimos directo la mini-ventana sin bloqueo
    if (cached && !cached.previewUrl) {
      openYoutubeMiniPopup(youtubeId);
      renderPopupActiveDeck(container, cached, poemTitle);
      return;
    }

    const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
    container.innerHTML = `
      <div class="inline-audio-deck" style="background-image: url('${thumbUrl}');">
        <div class="inline-audio-backdrop"></div>
        <div class="inline-audio-inner" style="justify-content:center; align-items:center; text-align:center;">
          <span class="mono-tag">♪ SINTONIZANDO PISTA MUSICAL...</span>
          <p style="margin:0.4rem 0 0; font-size:0.88rem; color:#cbd5e1;">Preparando audio para ${escapeHtml(poemTitle)}</p>
        </div>
      </div>
    `;

    resolveTrackInfo(youtubeId).then((info) => {
      if (!container.isConnected) return;
      if (!info || !info.previewUrl) {
        renderPopupActiveDeck(container, info || { youtubeId, title: poemTitle, artist: "YouTube", artwork: thumbUrl }, poemTitle, false);
        return;
      }

      container.innerHTML = `
        <div class="inline-audio-deck" style="background-image: url('${escapeHtml(info.artwork)}');">
          <div class="inline-audio-backdrop"></div>
          <div class="inline-audio-inner">
            <div class="deck-top">
              <img src="${escapeHtml(info.artwork)}" alt="" class="deck-cover" />
              <div class="deck-meta">
                <div class="deck-badge-row">
                  <div class="eq-bars playing" id="deck-eq">
                    <span></span><span></span><span></span><span></span>
                  </div>
                  <span class="deck-status-tag" id="deck-status-text">SONANDO EN BUCLE</span>
                </div>
                <p class="deck-song-title" title="${escapeHtml(info.title)}">${escapeHtml(info.title)}</p>
                <p class="deck-song-artist">${escapeHtml(info.artist)}</p>
              </div>
            </div>

            <div class="deck-controls-box">
              <div class="deck-transport">
                <button type="button" class="deck-play-btn" id="deck-toggle-play" aria-label="Pausar o reproducir">⏸</button>
                <input type="range" class="deck-seek" id="deck-seek" min="0" max="100" value="0" aria-label="Progreso de la pista" />
                <span class="deck-time" id="deck-time">0:00 / 0:30</span>
              </div>
              <div class="deck-extra-actions">
                <button type="button" class="deck-mini-btn active" id="deck-loop-btn">↻ Bucle activo</button>
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                  <button type="button" class="deck-mini-btn" data-popup-yt="${escapeHtml(youtubeId)}" title="Abrir video completo en ventana flotante sin salir del poemario">
                    🗗 Video completo (Mini-Ventana)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const playBtn = container.querySelector("#deck-toggle-play");
      const seekEl = container.querySelector("#deck-seek");
      const timeEl = container.querySelector("#deck-time");
      const eqEl = container.querySelector("#deck-eq");
      const statusEl = container.querySelector("#deck-status-text");
      const loopBtn = container.querySelector("#deck-loop-btn");

      inlinePlayerAudio.src = info.previewUrl;
      inlinePlayerAudio.loop = true;

      activeAudioTickHandler = () => {
        const cur = inlinePlayerAudio.currentTime || 0;
        const dur = inlinePlayerAudio.duration || 30;
        if (seekEl && dur > 0) {
          seekEl.value = String(Math.min(100, (cur / dur) * 100));
        }
        if (timeEl) {
          timeEl.textContent = `${formatSeconds(cur)} / ${formatSeconds(dur)}`;
        }
      };
      inlinePlayerAudio.addEventListener("timeupdate", activeAudioTickHandler);

      inlinePlayerAudio.play().catch(() => {
        if (playBtn) playBtn.textContent = "▶";
        eqEl?.classList.remove("playing");
        if (statusEl) statusEl.textContent = "LISTO PARA REPRODUCIR";
      });

      playBtn?.addEventListener("click", () => {
        if (inlinePlayerAudio.paused) {
          inlinePlayerAudio.play();
          playBtn.textContent = "⏸";
          eqEl?.classList.add("playing");
          if (statusEl) statusEl.textContent = inlinePlayerAudio.loop ? "SONANDO EN BUCLE" : "REPRODUCIENDO";
        } else {
          inlinePlayerAudio.pause();
          playBtn.textContent = "▶";
          eqEl?.classList.remove("playing");
          if (statusEl) statusEl.textContent = "EN PAUSA";
        }
      });

      seekEl?.addEventListener("input", () => {
        const dur = inlinePlayerAudio.duration || 30;
        inlinePlayerAudio.currentTime = (Number(seekEl.value) / 100) * dur;
      });

      loopBtn?.addEventListener("click", () => {
        inlinePlayerAudio.loop = !inlinePlayerAudio.loop;
        loopBtn.classList.toggle("active", inlinePlayerAudio.loop);
        loopBtn.textContent = inlinePlayerAudio.loop ? "↻ Bucle activo" : "↻ Repetir: No";
      });
    });
  }

  function renderPopupActiveDeck(container, info, poemTitle, alreadyOpened = true) {
    const thumbUrl = info.artwork || `https://i.ytimg.com/vi/${encodeURIComponent(info.youtubeId)}/hqdefault.jpg`;
    container.innerHTML = `
      <div class="inline-audio-deck" style="background-image: url('${escapeHtml(thumbUrl)}');">
        <div class="inline-audio-backdrop"></div>
        <div class="inline-audio-inner" style="justify-content:center; align-items:center; text-align:center;">
          <span class="deck-status-tag">${alreadyOpened ? "🔊 REPRODUCIENDO EN MINI-VENTANA FLOTANTE" : "♪ PISTA COMPLETA EN YOUTUBE"}</span>
          <p class="deck-song-title" style="white-space:normal;">${escapeHtml(info.title || poemTitle)}</p>
          <p class="deck-song-artist">${escapeHtml(info.artist || "Selección musical de Don Pedro")}</p>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem; justify-content:center; margin-top:0.5rem;">
            <button type="button" class="btn btn-primary" style="padding:0.5rem 1rem; font-size:0.84rem;" data-popup-yt="${escapeHtml(info.youtubeId)}">
              ▶ ${alreadyOpened ? "Traer Mini-Ventana al frente" : "Reproducir en Mini-Ventana Flotante"}
            </button>
            <button type="button" class="deck-mini-btn" data-trigger-ambient="1">🎹 O activar Piano &amp; Lluvia</button>
          </div>
        </div>
      </div>
    `;
  }

  function smartPlayInContainer(container, youtubeId, poemTitle, forceAudio = false) {
    if (!container || !youtubeId) return;
    if (IS_FILE_PROTOCOL || forceAudio) {
      mountInlineAudioDeck(container, youtubeId, poemTitle);
    } else {
      stopInlineAudioPlayer();
      container.innerHTML = buildOfficialYoutubeEmbedHtml(youtubeId, poemTitle, true);
    }
  }

  // ==========================================================================
  // SECCIÓN 3: SALA SONORA (JUKEBOX DE 49 POEMAS)
  // ==========================================================================
  function renderMediaEmbedHtml(youtubeId, title, autoPlay) {
    const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`;
    const cached = trackMetaCache.get(youtubeId);
    const subtitle = cached && cached.title ? cached.title : `Canción elegida para ${title}`;

    if (!IS_FILE_PROTOCOL && autoPlay) {
      return buildOfficialYoutubeEmbedHtml(youtubeId, title, true);
    }

    return `
      <div class="yt-poster-card" style="background-image: url('${thumbUrl}');">
        <div class="yt-poster-overlay"></div>
        <div class="yt-poster-content">
          <button type="button" class="yt-play-circle" data-play-jukebox="${escapeHtml(youtubeId)}" title="Reproducir música">▶</button>
          <strong id="jukebox-song-label" style="color:#f8fafc; font-size:0.95rem; max-width:38ch;">${escapeHtml(subtitle)}</strong>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem; justify-content:center;">
            <button type="button" class="btn-small" data-play-jukebox="${escapeHtml(youtubeId)}">
              ▶ Reproducir aquí
            </button>
            <button type="button" class="btn-small" data-popup-yt="${escapeHtml(youtubeId)}" title="Abre un reproductor compacto flotante con la canción completa">
              🗗 Mini-Ventana completa
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderJukebox(autoPlay = false) {
    stopInlineAudioPlayer();
    const poem = MUSICAL_POEMS[state.jukeboxIndex];
    if (!poem) return;

    document.getElementById("jukebox-index-tag").textContent = `PISTA ${String(state.jukeboxIndex + 1).padStart(2, "0")} / ${MUSICAL_POEMS.length}`;
    document.getElementById("jukebox-category").textContent = poem.musicTag || poem.category;
    document.getElementById("jukebox-title").innerHTML = formatTitleHtml(poem.title);
    document.getElementById("jukebox-date").textContent = `Escrito: ${poem.writtenAt || poem.publishedDate}`;
    document.getElementById("jukebox-verses").textContent = poem.fullText;
    document.getElementById("jukebox-yt-external").href = `https://www.youtube.com/watch?v=${encodeURIComponent(poem.youtubeId)}`;
    document.getElementById("btn-jukebox-open-poem").setAttribute("data-open-poem", String(poem.id));

    const mediaBox = document.getElementById("jukebox-media");
    if (autoPlay) {
      smartPlayInContainer(mediaBox, poem.youtubeId, poem.title);
    } else {
      mediaBox.innerHTML = renderMediaEmbedHtml(poem.youtubeId, poem.title, false);
      // Pre-cargar metadatos y stream en segundo plano para respuesta instantánea al pulsar Play
      const expectedId = poem.youtubeId;
      resolveTrackInfo(expectedId).then((info) => {
        if (!info || MUSICAL_POEMS[state.jukeboxIndex]?.youtubeId !== expectedId) return;
        const lbl = document.getElementById("jukebox-song-label");
        if (lbl && info.title) {
          lbl.textContent = `♪ ${info.title}`;
        }
      });
    }

    // Actualizar tira inferior
    document.querySelectorAll(".track-chip").forEach((chip, idx) => {
      chip.classList.toggle("active", idx === state.jukeboxIndex);
    });
  }

  function renderMusicalStrip() {
    const strip = document.getElementById("musical-poems-strip");
    if (!strip) return;
    strip.innerHTML = MUSICAL_POEMS.map((p, idx) => {
      const label = p.musicTag ? `${p.title} (${p.musicTag})` : p.title;
      return `<button type="button" class="track-chip ${idx === 0 ? "active" : ""}" data-track-idx="${idx}">♪ ${escapeHtml(label)}</button>`;
    }).join("");
  }

  // ==========================================================================
  // SECCIÓN 4 & 5: LÉXICO, INSPIRACIONES Y RINCÓN DEL POETA
  // ==========================================================================
  function renderLexiconAndInfluences() {
    const targetWords = [
      { label: "vida", key: "vida" },
      { label: "corazón", key: "corazon" },
      { label: "amor", key: "amor" },
      { label: "tiempo", key: "tiempo" },
      { label: "dios", key: "dios" },
      { label: "noche", key: "noche" },
      { label: "ojos", key: "ojos" },
      { label: "alma", key: "alma" },
      { label: "universo", key: "universo" },
      { label: "atardecer", key: "atardecer" },
      { label: "estrellas", key: "estrella" },
      { label: "melancolía", key: "melancolia" },
      { label: "miel", key: "miel" },
      { label: "lluvia", key: "lluvia" },
      { label: "luna", key: "luna" },
      { label: "soledad", key: "soledad" },
      { label: "recuerdo", key: "recuerdo" },
      { label: "cielo", key: "cielo" }
    ];

    const cloud = document.getElementById("lexicon-cloud");
    if (cloud) {
      const stats = targetWords
        .map((w) => {
          const re = new RegExp(`\\b${w.key}`, "i");
          const count = ALL_POEMS.filter((p) => re.test(p.normalizedSearch)).length;
          return { ...w, count };
        })
        .filter((w) => w.count > 0)
        .sort((a, b) => b.count - a.count);

      cloud.innerHTML = stats
        .map((w) => {
          const sizeRem = (0.86 + Math.min(w.count / 42, 0.42)).toFixed(2);
          return `<button type="button" class="lex-word" style="font-size:${sizeRem}rem;" data-lexicon="${w.key}">${escapeHtml(w.label)}<span class="lex-count">${w.count}</span></button>`;
        })
        .join("");
    }

    const infGrid = document.getElementById("influences-grid");
    if (infGrid) {
      infGrid.innerHTML = PROFILE.influences
        .map((inf) => {
          const rel = ALL_POEMS.find((p) => p.id === inf.relatedPoemId);
          return `
            <article class="influence-card glass-panel">
              <div>
                <span class="mono-tag">${escapeHtml(inf.category)}</span>
                <h4>${escapeHtml(inf.title)}</h4>
                <p>${escapeHtml(inf.detail)}</p>
              </div>
              ${
                rel
                  ? `<button type="button" class="tl-link" data-open-poem="${rel.id}">Leer ${escapeHtml(rel.title)} →</button>`
                  : ""
              }
            </article>
          `;
        })
        .join("");
    }

    const bioText = document.getElementById("suggested-bio-text");
    if (bioText) bioText.textContent = PROFILE.suggestedBio;

    const latestPoem = ALL_POEMS[0];
    const latestBtnTitle = document.getElementById("latest-poem-btn-title");
    if (latestBtnTitle && latestPoem) {
      latestBtnTitle.textContent = latestPoem.title;
    }

    const latestMusical = MUSICAL_POEMS[0];
    const latestMusicCard = document.getElementById("latest-music-card");
    const latestMusicTitle = document.getElementById("latest-music-title");
    if (latestMusical && latestMusicCard && latestMusicTitle) {
      latestMusicCard.setAttribute("data-jukebox-poem", String(latestMusical.id));
      latestMusicTitle.textContent = `${latestMusical.title} →`;
    }

    const linksGrid = document.getElementById("links-grid");
    if (linksGrid) {
      linksGrid.innerHTML = PROFILE.links
        .map((l) => {
          const isLatest = l.type === "latest" && latestPoem;
          const url = isLatest ? latestPoem.url : l.url;
          const handle = isLatest ? latestPoem.title : l.handle;
          return `
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="social-card">
            <span class="social-label"><span>${escapeHtml(l.label)}</span> <span>↗</span></span>
            <span class="social-handle">${escapeHtml(handle)}</span>
          </a>
        `;
        })
        .join("");
    }
  }

  // ==========================================================================
  // MODAL LECTOR INMERSIVO + MÉTRICA + GENERADOR DE POSTAL PNG
  // ==========================================================================
  function openPoemModal(poemId, pushHash = true) {
    const poem = ALL_POEMS.find((p) => p.id === Number(poemId));
    if (!poem) return;

    state.currentModalPoemId = poem.id;
    const modal = document.getElementById("poem-modal");
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";

    if (pushHash) {
      history.replaceState(null, "", `#poema-${poem.id}`);
    }

    const num = String(poem.catalogNumber).padStart(2, "0");
    document.getElementById("modal-catalog-num").textContent = `OBRA #${num} / ${ALL_POEMS.length}`;
    document.getElementById("modal-category").textContent = poem.category;
    document.getElementById("modal-adult-badge").classList.toggle("hidden", !poem.is18Plus);
    document.getElementById("modal-title").innerHTML = formatTitleHtml(poem.title);

    document.getElementById("modal-dates").innerHTML = `
      <span>✎ Escrito: ${escapeHtml(poem.writtenAt || "Sin registro horario")}</span>
      <span>✦ Publicado: ${escapeHtml(poem.publishedDate)}</span>
    `;

    // Música del poema
    const musicBox = document.getElementById("modal-music-box");
    if (poem.youtubeId) {
      const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(poem.youtubeId)}`;
      const cached = trackMetaCache.get(poem.youtubeId);
      const songText = cached && cached.title
        ? `♪ ${cached.title}`
        : `♪ Banda sonora elegida por Don Pedro ${poem.musicTag ? `(${poem.musicTag})` : ""}`;

      musicBox.classList.remove("hidden");
      musicBox.innerHTML = `
        <div class="modal-music-bar">
          <span class="mono-small" id="modal-song-label">${escapeHtml(songText)}</span>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
            <button type="button" class="btn-small" id="btn-modal-load-yt" data-yt="${escapeHtml(poem.youtubeId)}" data-title="${escapeHtml(poem.title)}">▶ Reproducir aquí</button>
            <button type="button" class="btn-small" data-popup-yt="${escapeHtml(poem.youtubeId)}">🗗 Mini-Ventana</button>
            <a href="${watchUrl}" target="_blank" rel="noopener noreferrer" class="btn-small" style="text-decoration:none;">YouTube ↗</a>
          </div>
        </div>
        <div id="modal-yt-slot"></div>
      `;

      const expectedYt = poem.youtubeId;
      resolveTrackInfo(expectedYt).then((info) => {
        if (!info || state.currentModalPoemId !== poem.id) return;
        const lbl = document.getElementById("modal-song-label");
        if (lbl && info.title) lbl.textContent = `♪ ${info.title}`;
      });
    } else {
      musicBox.classList.add("hidden");
      musicBox.innerHTML = "";
    }

    renderModalVersesAndMetrics(poem);

    // Nota de autor
    const noteBox = document.getElementById("modal-author-note");
    if (poem.authorNote) {
      noteBox.classList.remove("hidden");
      noteBox.innerHTML = `<strong class="mono-tag" style="display:block; margin-bottom:0.3rem;">// NOTA DE DON PEDRO</strong>${escapeHtml(poem.authorNote)}`;
    } else {
      noteBox.classList.add("hidden");
    }

    // Ecos / Comentarios
    const commentsBox = document.getElementById("modal-comments");
    if (poem.featuredComments && poem.featuredComments.length) {
      commentsBox.classList.remove("hidden");
      commentsBox.innerHTML = `
        <span class="mono-tag">// DIÁLOGOS CON LECTORES</span>
        ${poem.featuredComments
          .map(
            (c) => `
            <div class="echo-card">
              <strong>${escapeHtml(c.reader)}:</strong> «${escapeHtml(c.text)}»
              ${
                c.reply
                  ? `<div class="echo-reply"><strong>Respuesta de Don Pedro:</strong> «${escapeHtml(c.reply)}»</div>`
                  : ""
              }
            </div>
          `
          )
          .join("")}
      `;
    } else {
      commentsBox.classList.add("hidden");
    }

    document.getElementById("modal-stats").textContent = `👁 ${poem.views} lecturas · ♥ ${poem.likes} me gusta · ★ ${poem.favoritesCount} favoritos`;
    document.getElementById("modal-original-link").href = poem.url;
    document.getElementById("modal-scroll-body").scrollTop = 0;

    updateModalSaveButton();
  }

  function renderModalVersesAndMetrics(poem) {
    const versesEl = document.getElementById("modal-verses");
    const metricsSummaryEl = document.getElementById("modal-metrics-summary");
    versesEl.style.setProperty("--poem-size", `${state.readerFontSize}rem`);
    versesEl.classList.toggle("centered", state.readerCentered);

    const stanzas = poem.fullText.split(/\n\s*\n/);
    let verseCount = 0;
    const syllableCounts = [];

    versesEl.innerHTML = stanzas
      .map((stanza) => {
        const lines = stanza.split("\n");
        const linesHtml = lines
          .map((line) => {
            const syl = countPoeticSyllables(line);
            if (syl !== null) {
              verseCount++;
              syllableCounts.push(syl);
            }
            return `
              <div class="verse-line">
                <span>${escapeHtml(line)}</span>
                ${state.showMetrics && syl !== null ? `<span class="syllable-tag">${syl} síl.</span>` : ""}
              </div>
            `;
          })
          .join("");
        return `<div class="stanza">${linesHtml}</div>`;
      })
      .join("");

    const wordCount = poem.fullText.trim().split(/\s+/).filter(Boolean).length;
    const avgSyl = syllableCounts.length
      ? (syllableCounts.reduce((a, b) => a + b, 0) / syllableCounts.length).toFixed(1)
      : "—";
    const arteType = Number(avgSyl) >= 9 ? "Arte mayor / Verso libre" : "Arte menor / Cadencia breve";

    metricsSummaryEl.classList.toggle("hidden", !state.showMetrics);
    metricsSummaryEl.innerHTML = `
      <span>Estrofas: <strong>${stanzas.length}</strong></span>
      <span>Versos: <strong>${verseCount}</strong></span>
      <span>Palabras: <strong>${wordCount}</strong></span>
      <span>Promedio silábico: <strong>${avgSyl} síl.</strong> (${arteType})</span>
    `;

    document.getElementById("btn-toggle-metrics").classList.toggle("active", state.showMetrics);
    document.getElementById("btn-toggle-align").textContent = state.readerCentered ? "Editorial" : "Centrar";
  }

  function updateModalSaveButton() {
    const btn = document.getElementById("btn-modal-save");
    if (!btn || !state.currentModalPoemId) return;
    const saved = state.savedIds.has(state.currentModalPoemId);
    btn.textContent = saved ? "♥ Guardado" : "♡ Guardar";
    btn.classList.toggle("active", saved);
  }

  function closePoemModal() {
    stopInlineAudioPlayer();
    document.getElementById("poem-modal").classList.add("hidden");
    document.getElementById("modal-music-box").innerHTML = "";
    document.body.style.overflow = "";
    state.currentModalPoemId = null;
    if (window.location.hash.startsWith("#poema-")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  function navigateModalPoem(delta) {
    const pool = state.filteredPoems.length ? state.filteredPoems : ALL_POEMS;
    const idx = pool.findIndex((p) => p.id === state.currentModalPoemId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    openPoemModal(pool[nextIdx].id);
  }

  // Exportador de Postal Literaria PNG (1080x1350 para Instagram / WhatsApp)
  function exportPoemPostcard() {
    const poem = ALL_POEMS.find((p) => p.id === state.currentModalPoemId);
    if (!poem) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");

    const isLight = state.theme === "pergamino";
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    if (isLight) {
      grad.addColorStop(0, "#f8f3e8");
      grad.addColorStop(1, "#eae0cc");
    } else {
      grad.addColorStop(0, "#080c18");
      grad.addColorStop(0.55, "#111933");
      grad.addColorStop(1, "#090d1a");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Estrellas sutiles
    if (!isLight) {
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = `rgba(235, 225, 255, ${Math.random() * 0.45 + 0.1})`;
        ctx.beginPath();
        ctx.arc(Math.random() * 1080, Math.random() * 1350, Math.random() * 2 + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Marco interior editorial
    ctx.strokeStyle = isLight ? "rgba(74, 111, 64, 0.35)" : "rgba(120, 184, 101, 0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(68, 68, 944, 1214);

    // Cabecera
    ctx.fillStyle = isLight ? "#4a6f40" : "#78b865";
    ctx.font = "600 24px monospace";
    ctx.fillText(`// DON PEDRO · OBRA #${String(poem.catalogNumber).padStart(2, "0")}`, 120, 148);

    // Título
    ctx.fillStyle = isLight ? "#1e293b" : "#f8fafc";
    ctx.font = "bold 54px Georgia, serif";
    wrapCanvasText(ctx, poem.title, 120, 232, 840, 62, 2);

    // Línea divisoria dorada
    ctx.fillStyle = "#f5b942";
    ctx.fillRect(120, 315, 110, 4);

    // Versos (primeras líneas limpias)
    const rawLines = poem.fullText.split("\n").slice(0, 15);
    ctx.fillStyle = isLight ? "#293548" : "#e2e8f0";
    ctx.font = "italic 33px Georgia, serif";
    let y = 390;
    for (const line of rawLines) {
      if (y > 1090) break;
      if (!line.trim()) {
        y += 28;
        continue;
      }
      y = wrapCanvasText(ctx, line, 120, y, 840, 48, 2);
    }
    if (poem.fullText.split("\n").length > 15) {
      ctx.fillStyle = isLight ? "#64748b" : "#94a3b8";
      ctx.fillText("[...]", 120, y + 18);
    }

    // Pie de firma de Don Pedro
    ctx.fillStyle = isLight ? "#4a6f40" : "#78b865";
    ctx.font = "600 23px monospace";
    ctx.fillText(poem.writtenAt || poem.publishedDate, 120, 1185);

    ctx.fillStyle = isLight ? "#1e293b" : "#f1f5f9";
    ctx.font = "bold 28px Georgia, serif";
    ctx.fillText("— Don Pedro · Poemario Nocturno (Perú)", 120, 1230);

    const link = document.createElement("a");
    const slug = normalizeText(poem.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    link.download = `don-pedro-${slug || poem.id}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Postal PNG descargada lista para compartir");
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(" ");
    let line = "";
    let linesDrawn = 0;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, y);
        line = words[n] + " ";
        y += lineHeight;
        linesDrawn++;
        if (maxLines && linesDrawn >= maxLines) return y;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, y);
    return y + lineHeight;
  }

  // ==========================================================================
  // TOAST & EVENTOS GLOBALES
  // ==========================================================================
  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add("hidden"), 2900);
  }

  function bindEvents() {
    // Fallback de avatar si falla red
    const avatar = document.getElementById("hero-avatar");
    if (avatar) {
      avatar.addEventListener("error", () => {
        avatar.style.display = "none";
        const fb = avatar.nextElementSibling;
        if (fb) fb.style.display = "grid";
      });
    }

    // Selector de temas
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.getAttribute("data-set-theme")));
    });

    // Audio ambiental y Azar
    document.getElementById("btn-ambient-audio")?.addEventListener("click", toggleAmbientAudio);
    document.getElementById("btn-random-poem")?.addEventListener("click", () => {
      const rnd = ALL_POEMS[Math.floor(Math.random() * ALL_POEMS.length)];
      openPoemModal(rnd.id);
    });

    // Menú móvil
    const mobBtn = document.getElementById("btn-mobile-menu");
    const drawer = document.getElementById("nav-drawer");
    mobBtn?.addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      mobBtn.setAttribute("aria-expanded", String(open));
    });
    drawer?.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => drawer.classList.remove("open")));

    // Hero botones y citas
    document.getElementById("btn-open-featured")?.addEventListener("click", () => {
      if (ALL_POEMS[0]) openPoemModal(ALL_POEMS[0].id);
    });
    document.getElementById("btn-toggle-oracle")?.addEventListener("click", () => {
      document.getElementById("oracle-box")?.classList.toggle("hidden");
    });
    document.querySelectorAll("[data-mood]").forEach((btn) => {
      btn.addEventListener("click", () => openOracleRecommendation(btn.getAttribute("data-mood")));
    });

    document.getElementById("btn-prev-quote")?.addEventListener("click", () => {
      state.heroQuoteIndex = (state.heroQuoteIndex - 1 + PROFILE.heroQuotes.length) % PROFILE.heroQuotes.length;
      renderHeroQuote();
    });
    document.getElementById("btn-next-quote")?.addEventListener("click", () => {
      state.heroQuoteIndex = (state.heroQuoteIndex + 1) % PROFILE.heroQuotes.length;
      renderHeroQuote();
    });
    document.getElementById("hero-quote-source")?.addEventListener("click", (e) => {
      openPoemModal(e.currentTarget.getAttribute("data-poem-id"));
    });

    // Búsqueda y filtros
    const searchInput = document.getElementById("search-input");
    const clearSearchBtn = document.getElementById("btn-clear-search");
    searchInput?.addEventListener("input", () => {
      state.search = searchInput.value;
      clearSearchBtn?.classList.toggle("hidden", !state.search);
      renderPoems();
    });
    clearSearchBtn?.addEventListener("click", () => {
      searchInput.value = "";
      state.search = "";
      clearSearchBtn.classList.add("hidden");
      renderPoems();
    });

    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderPoems();
    });

    document.getElementById("view-grid")?.addEventListener("click", () => {
      state.viewMode = "grid";
      document.getElementById("view-grid").classList.add("active");
      document.getElementById("view-index").classList.remove("active");
      renderPoems();
    });
    document.getElementById("view-index")?.addEventListener("click", () => {
      state.viewMode = "index";
      document.getElementById("view-index").classList.add("active");
      document.getElementById("view-grid").classList.remove("active");
      renderPoems();
    });

    document.getElementById("filter-music")?.addEventListener("change", (e) => {
      state.onlyMusic = e.target.checked;
      renderPoems();
    });
    document.getElementById("filter-notes")?.addEventListener("change", (e) => {
      state.onlyNotes = e.target.checked;
      renderPoems();
    });
    document.getElementById("filter-saved")?.addEventListener("change", (e) => {
      state.onlySaved = e.target.checked;
      renderPoems();
    });
    document.getElementById("filter-adult")?.addEventListener("change", (e) => {
      state.includeAdult = e.target.checked;
      renderPoems();
    });

    document.querySelectorAll(".era-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.era = btn.getAttribute("data-era");
        document.querySelectorAll(".era-chip").forEach((b) => b.classList.toggle("active", b === btn));
        renderPoems();
      });
    });

    document.getElementById("btn-reset-filters")?.addEventListener("click", resetAllFilters);
    document.getElementById("btn-download-manuscript")?.addEventListener("click", downloadFullManuscript);
    document.getElementById("btn-clear-constellation")?.addEventListener("click", () => {
      state.constellationId = null;
      state.lexiconWord = null;
      renderPoems();
    });

    // Jukebox controles
    document.getElementById("btn-jukebox-prev")?.addEventListener("click", () => {
      state.jukeboxIndex = (state.jukeboxIndex - 1 + MUSICAL_POEMS.length) % MUSICAL_POEMS.length;
      renderJukebox(false);
    });
    document.getElementById("btn-jukebox-next")?.addEventListener("click", () => {
      state.jukeboxIndex = (state.jukeboxIndex + 1) % MUSICAL_POEMS.length;
      renderJukebox(false);
    });
    document.getElementById("btn-jukebox-random")?.addEventListener("click", () => {
      state.jukeboxIndex = Math.floor(Math.random() * MUSICAL_POEMS.length);
      renderJukebox(false);
    });

    // Biografía copiable
    document.getElementById("btn-copy-bio")?.addEventListener("click", () => {
      navigator.clipboard?.writeText(PROFILE.suggestedBio);
      showToast("Biografía copiada lista para Poemas del Alma");
    });

    // Controles del Modal Lector
    document.getElementById("btn-close-modal")?.addEventListener("click", closePoemModal);
    document.getElementById("modal-backdrop")?.addEventListener("click", closePoemModal);
    document.getElementById("btn-prev-poem")?.addEventListener("click", () => navigateModalPoem(-1));
    document.getElementById("btn-next-poem")?.addEventListener("click", () => navigateModalPoem(1));

    document.getElementById("btn-font-inc")?.addEventListener("click", () => {
      state.readerFontSize = Math.min(1.5, +(state.readerFontSize + 0.08).toFixed(2));
      const p = ALL_POEMS.find((x) => x.id === state.currentModalPoemId);
      if (p) renderModalVersesAndMetrics(p);
    });
    document.getElementById("btn-font-dec")?.addEventListener("click", () => {
      state.readerFontSize = Math.max(0.92, +(state.readerFontSize - 0.08).toFixed(2));
      const p = ALL_POEMS.find((x) => x.id === state.currentModalPoemId);
      if (p) renderModalVersesAndMetrics(p);
    });
    document.getElementById("btn-toggle-align")?.addEventListener("click", () => {
      state.readerCentered = !state.readerCentered;
      const p = ALL_POEMS.find((x) => x.id === state.currentModalPoemId);
      if (p) renderModalVersesAndMetrics(p);
    });
    document.getElementById("btn-toggle-metrics")?.addEventListener("click", () => {
      state.showMetrics = !state.showMetrics;
      const p = ALL_POEMS.find((x) => x.id === state.currentModalPoemId);
      if (p) renderModalVersesAndMetrics(p);
    });
    document.getElementById("btn-modal-save")?.addEventListener("click", () => {
      if (state.currentModalPoemId) toggleSavePoem(state.currentModalPoemId);
    });
    document.getElementById("btn-export-card")?.addEventListener("click", exportPoemPostcard);
    document.getElementById("btn-copy-poem")?.addEventListener("click", () => {
      const p = ALL_POEMS.find((x) => x.id === state.currentModalPoemId);
      if (!p) return;
      const text = `${p.title}\n\n${p.fullText}\n\n— Don Pedro\n${p.writtenAt || p.publishedDate}`;
      navigator.clipboard?.writeText(text);
      showToast("Poema copiado con firma al portapapeles");
    });

    // Delegación global de clics
    document.addEventListener("click", (e) => {
      const saveBtn = e.target.closest("[data-save-poem]");
      if (saveBtn) {
        e.stopPropagation();
        toggleSavePoem(Number(saveBtn.getAttribute("data-save-poem")));
        return;
      }

      const openEl = e.target.closest("[data-open-poem]");
      if (openEl) {
        openPoemModal(Number(openEl.getAttribute("data-open-poem")));
        return;
      }

      const catBtn = e.target.closest("[data-cat]");
      if (catBtn) {
        state.category = catBtn.getAttribute("data-cat");
        renderCategoryChips();
        renderPoems();
        return;
      }

      const constBtn = e.target.closest("[data-select-constellation]");
      if (constBtn) {
        state.constellationId = constBtn.getAttribute("data-select-constellation");
        state.lexiconWord = null;
        renderPoems();
        document.getElementById("antologia")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const lexBtn = e.target.closest("[data-lexicon]");
      if (lexBtn) {
        state.lexiconWord = lexBtn.getAttribute("data-lexicon");
        state.constellationId = null;
        renderPoems();
        document.getElementById("antologia")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const eraJump = e.target.closest("[data-filter-era]");
      if (eraJump) {
        const era = eraJump.getAttribute("data-filter-era");
        state.era = era;
        document.querySelectorAll(".era-chip").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-era") === era);
        });
        renderPoems();
        document.getElementById("antologia")?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const trackChip = e.target.closest("[data-track-idx]");
      if (trackChip) {
        state.jukeboxIndex = Number(trackChip.getAttribute("data-track-idx"));
        renderJukebox(false);
        return;
      }

      const jukeHighlight = e.target.closest("[data-jukebox-poem]");
      if (jukeHighlight) {
        const pid = Number(jukeHighlight.getAttribute("data-jukebox-poem"));
        const idx = MUSICAL_POEMS.findIndex((p) => p.id === pid);
        if (idx !== -1) {
          state.jukeboxIndex = idx;
          renderJukebox(true);
          document.getElementById("jukebox-stage")?.scrollIntoView({ behavior: "smooth" });
        }
        return;
      }

      const playJuke = e.target.closest("[data-play-jukebox]");
      if (playJuke) {
        const ytId = playJuke.getAttribute("data-play-jukebox");
        const currentPoem = MUSICAL_POEMS[state.jukeboxIndex];
        const mediaBox = document.getElementById("jukebox-media");
        smartPlayInContainer(mediaBox, ytId, currentPoem ? currentPoem.title : "Poema");
        return;
      }

      const forceAudioBtn = e.target.closest("[data-force-audio]");
      if (forceAudioBtn) {
        const ytId = forceAudioBtn.getAttribute("data-force-audio");
        const container = forceAudioBtn.closest("#jukebox-media, #modal-yt-slot");
        smartPlayInContainer(container, ytId, "Poema", true);
        return;
      }

      const popupBtn = e.target.closest("[data-popup-yt]");
      if (popupBtn) {
        const ytId = popupBtn.getAttribute("data-popup-yt");
        openYoutubeMiniPopup(ytId);
        return;
      }

      const modalLoadYt = e.target.closest("#btn-modal-load-yt");
      if (modalLoadYt) {
        const ytId = modalLoadYt.getAttribute("data-yt");
        const pTitle = modalLoadYt.getAttribute("data-title") || "Poema";
        const slot = document.getElementById("modal-yt-slot");
        if (slot) {
          smartPlayInContainer(slot, ytId, pTitle);
          modalLoadYt.remove();
        }
        return;
      }

      const triggerAmb = e.target.closest("[data-trigger-ambient]");
      if (triggerAmb) {
        toggleAmbientAudio();
      }
    });

    // Atajos de teclado en el lector
    document.addEventListener("keydown", (e) => {
      if (!state.currentModalPoemId) return;
      if (e.key === "Escape") closePoemModal();
      if (e.key === "ArrowLeft") navigateModalPoem(-1);
      if (e.key === "ArrowRight") navigateModalPoem(1);
    });
  }

  // ==========================================================================
  // INICIALIZACIÓN
  // ==========================================================================
  function init() {
    applyTheme(state.theme);
    initAtmosphereCanvas();
    renderHeroQuote();
    renderConstellations();
    renderCategoryChips();
    renderPoems();

    // Iniciar Jukebox automáticamente en el último poema con música (índice 0)
    state.jukeboxIndex = 0;
    renderMusicalStrip();
    renderJukebox(false);

    renderLexiconAndInfluences();
    bindEvents();

    // Deep-link directo #poema-847186
    const hashMatch = window.location.hash.match(/^#poema-(\d+)$/);
    if (hashMatch) {
      openPoemModal(Number(hashMatch[1]), false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
