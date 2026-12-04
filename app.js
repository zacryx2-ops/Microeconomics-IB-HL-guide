(function () {
  "use strict";
  const DATA = window.PLATFORM;
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const storeKey = "ib-economics-micro-v1";
  const pageNames = {learn:"Learning notes",diagrams:"Diagram lab",cases:"Policy cases",concepts:"Concept map",practice:"Practice bank",sources:"Sources & approach"};
  const initial = {page:"learn",topic:"",completed:[],attemptedTopics:[],practiceChecks:{},days:[],lastDate:"",theme:"light"};
  let state = readState();
  let toastTimer = 0;

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "{}");
      return Object.assign({}, initial, saved);
    } catch (_) { return Object.assign({}, initial); }
  }
  function saveState() {
    try { localStorage.setItem(storeKey, JSON.stringify(state)); }
    catch (_) { /* The platform remains usable when browser storage is unavailable. */ }
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function getTopic(id) { return DATA.topics.find(t => t.id === id) || DATA.topics[0]; }
  function getTerm(id) { return DATA.terms.find(t => t.id === id); }
  function getSource(id) { return DATA.sources.find(s => s.id === id); }
  function noteSourceLabel() { return "IB Economics Guide 2024, Unit 2, pp. 25–33; Tragakes, 3rd ed. (2020), Unit 2, chs. 2–7."; }
  function sourceLinks(ids) {
    return (ids || []).map(id => {
      const s = getSource(id);
      return s ? "<a href='" + esc(s.url) + "' target='_blank' rel='noopener noreferrer'>" + esc(s.publisher) + " ↗</a>" : "";
    }).join("");
  }
  function markStudy() {
    const today = new Date().toLocaleDateString("en-CA");
    if (state.lastDate !== today) {
      state.days = (state.days || []).filter(d => d !== today).concat(today).slice(-30);
      state.lastDate = today;
      saveState();
    }
  }
  function streakLength() {
    const days = (state.days || []).slice().sort().reverse();
    if (!days.length) return 0;
    const now = new Date();
    let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let n = 0;
    for (const day of days) {
      const expected = cursor.toLocaleDateString("en-CA");
      if (day === expected) { n++; cursor.setDate(cursor.getDate() - 1); }
      else if (n === 0 && day === new Date(cursor.getTime() - 86400000).toLocaleDateString("en-CA")) { cursor.setDate(cursor.getDate() - 1); n++; }
      else break;
    }
    return n;
  }
  function completionRate() { return Math.round(((state.completed || []).length / DATA.topics.length) * 100); }
  function topicIndex(id) { return DATA.topics.findIndex(t => t.id === id); }
  function topicCases(topicId) {
    const lookup = {
      "2.1":["uk-sdil"],"2.2":["uk-ev-grant"],"2.3":["india-msp"],"2.4":["eu-energy-label","chile-food-labels"],
      "2.5":["uk-sdil","singapore-erp","ireland-bag-levy"],"2.6":["india-msp"],"2.7":["ireland-bag-levy","nz-ets","brazil-bolsa-familia"],
      "2.8":["ireland-bag-levy","nz-ets","swiss-co2","eu-ets","uk-sdil","singapore-erp"],
      "2.9":["india-vaccines"],"2.10":["chile-food-labels","eu-energy-label"],"2.11":["eu-ets","nz-ets"],"2.12":["brazil-bolsa-familia","india-msp","australia-nmw"]
    };
    const ids = lookup[topicId] || [];
    return ids.map(id => DATA.cases.find(c => c.id === id)).filter(Boolean);
  }

  function renderTopicNavigation() {
    $("#topic-nav").innerHTML = DATA.topics.map(t => {
      const complete = (state.completed || []).includes(t.id);
      return "<button class='topic-link " + (state.page === "learn" && state.topic === t.id ? "active" : "") + "' data-topic='" + t.id + "'><span class='topic-num'>" + t.id + "</span><span>" + esc(t.title) + "</span>" + (complete ? "<span class='topic-check'>✓</span>" : "") + "</button>";
    }).join("");
    $("#mobile-topic-strip").innerHTML = DATA.topics.map(t => "<button class='" + (state.page === "learn" && state.topic === t.id ? "active" : "") + "' data-topic='" + t.id + "'>" + t.id + "</button>").join("");
    $("#avatar-progress").textContent = completionRate() + "%";
    $("#streak-count").textContent = streakLength() + (streakLength() === 1 ? " day" : " days");
    $$("#streak-dots i").forEach((el, i) => el.classList.toggle("done", i < Math.min(7, streakLength())));
  }

  function navigate(page, topicId, updateHash) {
    state.page = pageNames[page] ? page : "learn";
    if (topicId) state.topic = topicId;
    if (state.page === "learn" && state.topic && !DATA.topics.some(t => t.id === state.topic)) state.topic = "2.1";
    markStudy();
    saveState();
    if (updateHash !== false) {
      const hash = "#" + state.page + (state.page === "learn" && state.topic ? "/" + state.topic : "");
      try { history.replaceState(null, "", hash); } catch (_) { /* Navigation remains available without URL updates. */ }
    }
    document.body.classList.remove("menu-open");
    $("#menu-button").setAttribute("aria-expanded", "false");
    render();
  }
  function parseHash() {
    const parts = location.hash.replace(/^#/, "").split("/");
    const page = pageNames[parts[0]] ? parts[0] : "learn";
    navigate(page, parts[1] || state.topic, false);
  }

  function render() {
    document.body.dataset.theme = state.theme || "light";
    renderTopicNavigation();
    $("#current-crumb").textContent = pageNames[state.page] || "Learning notes";
    $$(".nav-item[data-page]").forEach(b => b.classList.toggle("active", b.dataset.page === state.page));
    const root = $("#page-root");
    if (state.page === "learn") root.innerHTML = state.topic ? renderTopic(getTopic(state.topic)) : renderLearnHome();
    else if (state.page === "diagrams") root.innerHTML = renderDiagrams();
    else if (state.page === "cases") root.innerHTML = renderCases();
    else if (state.page === "concepts") root.innerHTML = renderConcepts();
    else if (state.page === "practice") root.innerHTML = renderPractice();
    else root.innerHTML = renderSources();
    refreshGraphWidgets();
  }

  function renderLearnHome() {
    const pct = completionRate();
    const last = getTopic(state.topic || "2.1");
    return "<section class='welcome-grid'>" +
      "<div class='welcome-card'><span class='eyebrow'>A connected microeconomics course</span><h1>Understand the system behind the market.</h1><p>Follow the IB syllabus from demand and supply to externalities, market power and equity. Short explanations, precise diagrams, real policy and practice in one place.</p><div class='welcome-actions'><button class='button' data-topic='2.1'>Start with demand <span class='icon-arrow'>→</span></button><button class='text-button' data-page='diagrams'>Explore diagrams</button></div>" +
      "<svg class='welcome-decoration' viewBox='0 0 150 130' aria-hidden='true'><path d='M18 25h112M18 65h112M18 105h112' stroke='rgba(255,255,255,.14)'/><path d='M25 23c30 10 40 22 62 44s28 24 53 39' fill='none' stroke='#9ec9b7' stroke-width='2'/><path d='M25 112c24-4 38-22 56-39s34-34 59-47' fill='none' stroke='#d4a565' stroke-width='2'/><circle cx='79' cy='66' r='4' fill='#f0ead8'/><text x='87' y='60' fill='#e6eee3' font-size='9'>E</text></svg></div>" +
      "<div class='welcome-stat'><div class='welcome-stat-top'><span>Topic completion</span><span>Unit 2</span></div><div class='stat-ring' style='background:conic-gradient(var(--sea) " + (pct * 3.6) + "deg, #e7e9e1 0)'><span>" + pct + "%</span></div><div class='welcome-stat-bottom'><div><b>" + (state.completed || []).length + " <small>/ " + DATA.topics.length + " topics</small></b><small>Marked complete</small></div><button class='text-button' data-open-progress>View progress ↗</button></div></div></section>" +
      "<section><div class='section-kicker'>Unit 2 · syllabus map</div><div class='topic-grid'>" + DATA.topics.map(t => {
        const done = (state.completed || []).includes(t.id);
        return "<button class='topic-card' data-topic='" + t.id + "'><div class='topic-card-top'><span class='topic-index'>" + t.id + "</span><span class='topic-badge'>" + (t.level === "HL only" ? "HL" : "SL + HL") + "</span></div><h3>" + esc(t.title) + "</h3><p>" + esc(t.short) + "</p><div class='topic-card-foot'><span>Open topic →</span><span class='topic-status'>" + (done ? "✓ Done" : "Start") + "</span></div></button>";
      }).join("") + "</div></section>" +
      "<section class='quick-grid'><div class='quick-card'><span class='eyebrow'>Keep connecting ideas</span><h3>Choose a way to study</h3><div class='quick-links'><button class='quick-link' data-page='diagrams'><strong>Diagram lab</strong><span>Explore shifts, wedges and welfare areas</span></button><button class='quick-link' data-page='cases'><strong>Policy cases</strong><span>Search sourced examples by instrument</span></button><button class='quick-link' data-page='practice'><strong>Practice bank</strong><span>Build an exam answer step by step</span></button></div></div><div class='quick-card continue-card'><div><span class='eyebrow'>Continue learning</span><h3>" + esc(last.id + " · " + last.title) + "</h3><p>Keep going from the current syllabus topic. Completion is saved on this device.</p></div><button class='button button-quiet' data-topic='" + esc(last.id) + "'>Open topic <span class='icon-arrow'>→</span></button></div></section>";
  }

  function renderTopic(t) {
    const index = topicIndex(t.id);
    const prev = DATA.topics[index - 1];
    const next = DATA.topics[index + 1];
    const done = (state.completed || []).includes(t.id);
    const map = DATA.maps.find(m => m.topic === t.id);
    const cases = topicCases(t.id).slice(0, 2);
    const q = t.question;
    const formulaHTML = (t.formulas || []).map(f => "<span class='formula-chip'><b>FORMULA</b><span>" + esc(f) + "</span></span>").join("");
    const chainHTML = "<div class='chain'>" + t.chain.map((part, i) => (i ? "<span class='chain-arrow'>→</span>" : "") + "<span>" + esc(part) + "</span>").join("") + "</div>";
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>IB Economics HL · Unit 2</span><h1>Microeconomics notes</h1><p class='lede'>Syllabus-led explanations with the causal chain made visible. Each topic separates core theory, coursebook synthesis and sourced applications.</p><div class='heading-meta'><span class='meta-chip'><b>12</b> syllabus topics</span><span class='meta-chip'><b>" + esc(t.level) + "</b></span><span class='meta-chip'>Topic " + esc(t.id) + "</span></div></div><button class='button button-quiet heading-action' data-page='concepts'>Open concept map <span class='icon-arrow'>↗</span></button></div>" +
    "<div class='content-layout'><article class='article-column'>" +
      "<div class='topic-title-row'><span class='topic-number-large'>" + esc(t.id) + "</span><div><h1>" + esc(t.title) + "</h1><p class='topic-subtitle'>" + esc(t.short) + "</p></div></div>" +
      "<section class='topic-section-block' id='core'><div class='block-header'><span class='block-letter'>A</span><h3>Core concept</h3><span class='block-note'>THE IDEA</span></div><div class='definition-box'><p><b>Definition.</b> " + esc(t.definition) + "</p></div><div class='intuition'><span class='bulb'>✦</span><p><b>Economic intuition.</b> " + esc(t.intuition) + "</p></div><ul class='bullet-list' style='margin-top:11px'>" + t.assumptions.map(a => "<li>" + esc(a) + "</li>").join("") + "</ul><div class='callout info'><span class='callout-mark'>i</span><span><strong>Why it matters.</strong> " + esc(t.why) + "</span></div></section>" +
      "<section class='topic-section-block' id='mechanism'><div class='block-header'><span class='block-letter'>B</span><h3>Mechanism & application</h3><span class='block-note'>FOLLOW THE CHANGE</span></div><ol class='bullet-list'>" + t.mechanism.map(x => "<li>" + esc(x) + "</li>").join("") + "</ol>" + chainHTML + "<div class='formula-row'>" + formulaHTML + "</div><div class='callout'><span class='callout-mark'>↗</span><span><strong>Example.</strong> " + esc(t.example) + "</span></div>" + (t.callout ? "<div class='callout info'><span class='callout-mark'>!</span><span><strong>Precision check.</strong> " + esc(t.callout) + "</span></div>" : "") + "<p class='source-line'><b>Coursebook synthesis</b> · " + esc(noteSourceLabel()) + "</p></section>" +
      "<section class='topic-section-block' id='diagram'><div class='block-header'><span class='block-letter'>C</span><h3>Interactive diagram</h3><span class='block-note'>DRAG OR TOGGLE TO EXPLORE</span></div>" + graphWidget(t.diagram, "note-" + t.id.replace(".","-"), true) + "</section>" +
      "<section class='topic-section-block' id='evaluation'><div class='block-header'><span class='block-letter'>D</span><h3>Evaluation</h3><span class='block-note'>CONDITIONAL REASONING</span></div><div class='eval-grid'><div class='eval-card'><h4><span>＋</span> Strength</h4><p>" + esc(t.eval.strength) + "</p></div><div class='eval-card warn'><h4><span>−</span> Limitation</h4><p>" + esc(t.eval.limit) + "</p></div><div class='eval-card'><h4><span>◷</span> Short run / long run</h4><p><b>Short run:</b> " + esc(t.eval.short) + " <b>Long run:</b> " + esc(t.eval.long) + "</p></div><div class='eval-card'><h4><span>◎</span> Stakeholders</h4><p>" + esc(t.eval.stakeholders) + "</p></div></div></section>" +
      "<section class='topic-section-block' id='questions'><div class='block-header'><span class='block-letter'>E</span><h3>Check your understanding</h3><span class='block-note'>FEEDBACK AFTER EACH CHOICE</span></div>" + renderMiniQuiz(q, t.id) + "</section>" +
      "<section class='topic-section-block'><div class='block-header'><span class='block-letter'>↗</span><h3>Real-world bridge</h3><span class='block-note'>ADDITIONAL RESEARCH</span></div>" + (cases.length ? cases.map(c => "<div class='mini-source'><strong>" + esc(c.country + " · " + c.title) + "</strong><br>" + esc(c.analysis) + "</div>" + sourceLinks(c.sources)).join("<hr style='border:0;border-top:1px solid var(--line);margin:10px 0'>") : "<p class='mini-source'>Use the policy case library to find a current application linked to this subtopic.</p>") + "<p class='source-line'><b>Research label</b> · Case claims link to the responsible agency or institution.</p></section>" +
      "</article><aside class='topic-aside'><div class='aside-card'><h3>In this topic</h3><div class='aside-nav'><button data-scroll='core'>A · Core concept</button><button data-scroll='mechanism'>B · Mechanism</button><button data-scroll='diagram'>C · Diagram</button><button data-scroll='evaluation'>D · Evaluation</button><button data-scroll='questions'>E · Questions</button></div></div><div class='aside-card'><h3>Connected concepts</h3><div class='aside-relations'>" + t.terms.slice(0, 8).map(id => {const term=getTerm(id);return term?"<button class='term-chip' data-open-term='" + id + "'>" + esc(term.term) + "</button>":"";}).join("") + "</div><button class='text-button' style='margin-top:10px' data-page='concepts' data-map-topic='" + t.id + "'>Open concept map →</button></div><div class='aside-card'><h3>Progress</h3><p class='mini-source'>Mark the topic complete after you can explain the mechanism and diagram from memory.</p><button class='button button-quiet complete-button " + (done ? "done" : "") + "' data-complete-topic='" + t.id + "'>" + (done ? "✓ Completed" : "Mark topic complete") + "</button>" + (next ? "<button class='button button-quiet next-topic' data-topic='" + next.id + "'><span>Next topic</span><span>" + next.id + " →</span></button>" : "") + "</div><div class='aside-card'><h3>Core syllabus focus</h3><p class='mini-source'>This page follows <strong>" + esc(t.id + " " + t.title) + "</strong> in Unit 2. HL extensions are labeled explicitly.</p><button class='text-button' data-page='diagrams' data-diagram-topic='" + t.id + "'>Related diagrams →</button></div></aside></div>";
  }

  function renderMiniQuiz(q, topicId) {
    const letters = ["A","B","C","D"];
    return "<div class='quiz-card' data-quiz-topic='" + topicId + "' data-answer='" + q.answer + "' data-feedback='" + esc(q.feedback) + "'><div class='quiz-label'><span>Quick check · " + topicId + "</span><span>Choose one</span></div><h4>" + esc(q.prompt) + "</h4><div class='answer-options'>" + q.options.map((opt,i) => "<button class='answer-option' data-quiz-option='" + i + "'><span class='option-letter'>" + letters[i] + "</span><span>" + esc(opt) + "</span></button>").join("") + "</div><div class='feedback' aria-live='polite'></div></div>";
  }

  function openTerm(id) {
    state.selectedTerm = id;
    const term = getTerm(id);
    if (term) state.mapTopic = term.topic;
    navigate("concepts", null, true);
  }
  function renderCases() {
    const countries = Array.from(new Set(DATA.cases.map(c => c.country))).sort();
    const countryCount = countries.length;
    const instruments = Array.from(new Set(DATA.cases.flatMap(c => c.instruments))).sort();
    const failures = Array.from(new Set(DATA.cases.flatMap(c => c.failures))).sort();
    const query = state.caseQuery || "";
    const selectedCountry = state.caseCountry || "all";
    const selectedInstrument = state.caseInstrument || "all";
    const selectedFailure = state.caseFailure || "all";
    const result = DATA.cases.filter(c => {
      const hay = [c.country,c.title,c.problem,c.intervention,c.analysis,c.evaluation,c.paper].concat(c.tags,c.concepts,c.instruments,c.failures).join(" ").toLowerCase();
      return (!query || hay.includes(query.toLowerCase())) && (selectedCountry === "all" || c.country === selectedCountry) &&
        (selectedInstrument === "all" || c.instruments.includes(selectedInstrument)) && (selectedFailure === "all" || c.failures.includes(selectedFailure));
    });
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>Additional research · sourced applications</span><h1>Policy case library</h1><p class='lede'>Search evidence by country, policy instrument, market failure or concept. Policy claims link directly to government and institutional sources; evaluation points are economic analysis, not claims that one policy caused every observed change.</p><div class='heading-meta'><span class='meta-chip'><b>" + DATA.cases.length + "</b> cases</span><span class='meta-chip'><b>" + countryCount + "</b> countries / jurisdictions</span><span class='meta-chip'>Evidence dated to the source</span></div></div></div>" +
      "<div class='toolbar'><label class='search-box'><input id='case-search' type='search' placeholder='Search examples, concepts, evidence…' value='" + esc(query) + "' aria-label='Search policy cases'></label><select class='filter-select' id='case-country'><option value='all'>All countries</option>" + countries.map(x => "<option " + (selectedCountry===x?"selected":"") + ">" + esc(x) + "</option>").join("") + "</select><select class='filter-select' id='case-instrument'><option value='all'>All instruments</option>" + instruments.map(x => "<option " + (selectedInstrument===x?"selected":"") + ">" + esc(x) + "</option>").join("") + "</select><select class='filter-select' id='case-failure'><option value='all'>All problems</option>" + failures.map(x => "<option " + (selectedFailure===x?"selected":"") + ">" + esc(x) + "</option>").join("") + "</select><span class='result-count'>" + result.length + " results</span></div>" +
      (result.length ? "<div class='case-grid'>" + result.map(c => renderCaseCard(c)).join("") + "</div>" : "<div class='practice-empty'><strong>No cases match these filters.</strong>Try a broader search or choose all countries and instruments.</div>");
  }
  function renderCaseCard(c) {
    const ev = c.evidence || "";
    return "<article class='case-card'><div class='case-topline'><span class='case-country'>◉ " + esc(c.country) + "</span><span class='case-year'>" + esc(c.year) + "</span></div><h3>" + esc(c.title) + "</h3><p class='case-summary'>" + esc(c.problem) + "</p><div class='case-facts'><div class='case-fact'><b>Intervention</b><p>" + esc(c.intervention) + "</p></div><div class='case-fact'><b>Evidence</b><p>" + esc(ev) + "</p></div><div class='case-fact'><b>Economic analysis</b><p>" + esc(c.analysis) + "</p></div><div class='case-fact'><b>Evaluation</b><p>" + esc(c.evaluation) + "</p></div><div class='case-fact'><b>IB application</b><p>" + esc(c.paper) + "</p></div></div><div class='case-tags'>" + c.concepts.map(x=>"<span class='tag'>" + esc(x) + "</span>").join("") + c.instruments.map(x=>"<span class='tag'>" + esc(x) + "</span>").join("") + "</div><div class='case-sources'>" + sourceLinks(c.sources) + "</div>" + (c.id==="australia-nmw"?"<div class='case-note'>Extension example: the IB Unit 2 guide does not prescribe a labour-market minimum-wage diagram.</div>":"") + "</article>";
  }

  function renderSources() {
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>How this platform is built</span><h1>Sources & approach</h1><p class='lede'>Syllabus structure sets the boundaries. Coursebook explanations add teaching depth. External research supplies dated examples and evidence.</p></div></div>" +
      "<div class='approach-note'><strong>Content labels.</strong> “Syllabus focus” follows the supplied IB guide; “Coursebook synthesis” paraphrases the supplied coursebook; “Additional research” identifies current policy and evidence from linked primary or institutional sources. Interactive numeric diagrams are illustrative models unless a case gives a sourced figure. <a href='content-map.md' target='_blank' rel='noopener'>Open the topic-by-topic content checklist ↗</a></div>" +
      "<div class='section-kicker'>Reference documents</div><div class='source-grid'>" + DATA.referenceDocs.map(d=>"<article class='source-document'><span class='source-type'>" + esc(d.kind) + "</span><strong>" + esc(d.title) + "</strong><span>" + esc(d.detail) + "</span></article>").join("") + "</div>" +
      "<div class='section-kicker' style='margin-top:24px'>External sources</div><div class='source-grid'>" + DATA.sources.map(s=>"<article class='source-card'><span class='source-type'>" + esc(s.publisher) + "</span><h3>" + esc(s.title) + "</h3><p>" + esc(s.claim) + "</p><div class='source-date'>" + esc(s.date) + "</div><a href='" + esc(s.url) + "' target='_blank' rel='noopener noreferrer'>Open primary source ↗</a></article>").join("") + "</div>" +
      "<div class='section-kicker' style='margin-top:24px'>Economic precision notes</div><ul class='bullet-list'><li>Demand and supply graphs hold other determinants constant; a price change causes movement along a curve, while a non-price determinant shifts it.</li><li>For competitive equilibrium, combined surplus can be maximized when private and social costs/benefits align. Consumer surplus alone is a different measure.</li><li>For externalities, MSC = MPC + MEC and MSB = MPB + MEB. Welfare loss is the net social surplus lost between market and efficient quantities.</li><li>Tax incidence depends on relative elasticities; the side that legally remits a tax need not bear its full economic burden.</li><li>A subsidy’s fiscal cost is the payment per unit multiplied by the subsidized quantity. It is distinct from the welfare gain.</li><li>Case-study outcomes are attributed to the reporting institution; observed changes may also reflect other policies, technology and economic conditions.</li></ul>";
  }

  function renderMiniTopicLink(id) {
    const t = getTopic(id);
    return "<button class='term-chip' data-topic='" + t.id + "'>" + esc(t.id + " " + t.title) + "</button>";
  }

  function renderPractice() {
    const q = state.practiceQuery || "";
    const topicFilter = state.practiceTopic || "all";
    const typeFilter = state.practiceType || "all";
    const difficultyFilter = state.practiceDifficulty || "all";
    const types = Array.from(new Set(DATA.questions.map(x=>x.type))).sort();
    const result = DATA.questions.filter(x => {
      const hay = [x.prompt,x.context,x.type,x.topic].join(" ").toLowerCase();
      return (!q || hay.includes(q.toLowerCase())) && (topicFilter==="all" || x.topic===topicFilter) && (typeFilter==="all" || x.type===typeFilter) && (difficultyFilter==="all" || String(x.difficulty)===difficultyFilter);
    });
    const attempted = (state.attemptedTopics || []).length;
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>Recall → application → evaluation</span><h1>Practice bank</h1><p class='lede'>Attempt each prompt before opening the answer guide. Extended-response guidance includes structure, theory, diagram, application, evaluation and a marking checklist.</p><div class='heading-meta'><span class='meta-chip'><b>" + DATA.questions.length + "</b> questions</span><span class='meta-chip'><b>" + attempted + "</b> topics attempted</span><span class='meta-chip'>Progress saved on this device</span></div></div><button class='button button-quiet heading-action' data-open-progress>View progress ↗</button></div>" +
      "<div class='toolbar'><label class='search-box'><input id='practice-search' type='search' placeholder='Search a command term or concept…' value='" + esc(q) + "' aria-label='Search practice questions'></label><select class='filter-select' id='practice-topic'><option value='all'>All topics</option>" + DATA.topics.map(t=>"<option value='"+t.id+"' "+(topicFilter===t.id?"selected":"")+">"+t.id+" · "+esc(t.title)+"</option>").join("") + "</select><select class='filter-select' id='practice-type'><option value='all'>All formats</option>" + types.map(x=>"<option "+(typeFilter===x?"selected":"")+">"+esc(x)+"</option>").join("") + "</select><select class='filter-select' id='practice-difficulty'><option value='all'>All levels</option><option value='1' "+(difficultyFilter==="1"?"selected":"")+">Level 1 · Recall</option><option value='2' "+(difficultyFilter==="2"?"selected":"")+">Level 2 · Apply</option><option value='3' "+(difficultyFilter==="3"?"selected":"")+">Level 3 · Analyse / evaluate</option></select><span class='result-count'>" + result.length + " questions</span></div>" +
      (result.length ? "<div class='practice-list'>" + result.map(x=>renderQuestion(x)).join("") + "</div>" : "<div class='practice-empty'><strong>No questions match.</strong>Adjust a filter or search for a broader term.</div>");
  }
  function renderQuestion(q) {
    const open = state.openQuestion === q.id;
    return "<article class='question-card' data-question='" + q.id + "'><div class='question-top'><span class='question-type'>" + esc(q.topic) + " · " + esc(q.type) + "</span><span class='difficulty' aria-label='Difficulty level " + q.difficulty + "'>" + [1,2,3].map(i=>"<i class='"+(i<=q.difficulty?"on":"")+"'></i>").join("") + "</span></div><h3>" + esc(q.prompt) + "</h3><p class='context'>" + esc(q.context) + "</p><div class='question-actions'><button class='button button-quiet' data-reveal-question='" + q.id + "'>" + (open?"Hide guidance":"Reveal answer guide") + "</button><button class='text-button' data-attempt-question='" + q.id + "'>" + ((state.practiceChecks||{})[q.id]?"✓ Attempted":"I attempted this") + "</button><span class='result-count'>" + esc(q.topic) + "</span></div><div class='answer-panel " + (open?"open":"") + "'>" + renderQuestionGuide(q) + "</div></article>";
  }
  function renderQuestionGuide(q) {
    return "<h4>Suggested structure / core theory</h4><p>" + esc(q.theory) + "</p><h4>Diagram or representation</h4><p>" + esc(q.diagram) + "</p><h4>Application and analysis</h4><p>" + esc(q.application + " " + q.analysis) + "</p><h4>Evaluation / judgment</h4><p>" + esc(q.evaluation) + "</p><div class='marking-checklist'><h4>Marking checklist</h4>" + q.checklist.map((x,i)=>"<label><input type='checkbox' data-checklist='" + q.id + "' data-check='" + i + "' " + (((state.checklists||{})[q.id]||[]).includes(i)?"checked":"") + "> " + esc(x) + "</label>").join("") + "</div>";
  }

  function renderConcepts() {
    const topicId = state.mapTopic || state.topic || "2.1";
    const map = DATA.maps.find(m=>m.topic===topicId) || DATA.maps[0];
    const selectedId = state.selectedTerm && map.nodes.includes(state.selectedTerm) ? state.selectedTerm : map.nodes[0];
    const selected = getTerm(selectedId);
    const topic = getTopic(map.topic);
    const relatedLinks = map.links.filter(l=>l[0]===selectedId || l[1]===selectedId);
    const allQ = state.glossaryQuery || "";
    const filtered = DATA.terms.filter(t=>!allQ || (t.term+" "+t.definition+" "+t.explanation+" "+t.topic).toLowerCase().includes(allQ.toLowerCase()));
    const connectionCards = map.links.map(l=>{
      const left=getTerm(l[0]), right=getTerm(l[1]);
      if(!left||!right) return "";
      return "<button class='concept-node' data-select-term='" + left.id + "'>" + esc(left.term) + "</button><span class='concept-arrow' aria-hidden='true'>→</span><button class='concept-node' data-select-term='" + right.id + "'>" + esc(right.term) + "</button>";
    }).join("<span class='concept-arrow' style='opacity:.35;padding:0 3px'>·</span>");
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>Definitions with their links visible</span><h1>Concept map & glossary</h1><p class='lede'>Select a syllabus subtopic, follow the causal connections, then open any term for its definition, practical meaning, example and directly related ideas.</p></div></div>" +
      "<div class='toolbar'><select class='filter-select' id='map-topic' aria-label='Choose a syllabus subtopic'>" + DATA.topics.map(t=>"<option value='"+t.id+"' "+(map.topic===t.id?"selected":"")+">"+t.id+" · "+esc(t.title)+"</option>").join("") + "</select><label class='search-box'><input id='glossary-search' type='search' placeholder='Search all glossary terms…' value='" + esc(allQ) + "' aria-label='Search glossary'></label><span class='result-count'>" + filtered.length + " terms</span></div>" +
      "<div class='concept-layout'><section class='map-card'><span class='eyebrow'>Subtopic " + esc(topic.id) + "</span><h3>" + esc(topic.title) + " · concept connections</h3><p class='map-intro'>Each arrow is a causal or definitional relationship. Click a term to inspect it; then read the explanation for why the concepts connect.</p><div class='concept-chain'>" + map.nodes.map((id,i)=>{const term=getTerm(id);return (i?"<span class='concept-arrow'>→</span>":"")+"<button class='concept-node "+(id===selectedId?"selected":"")+"' data-select-term='"+id+"'>"+esc(term?term.term:id)+"</button>";}).join("") + "</div><div class='section-kicker'>Why the links matter</div>" + (relatedLinks.length?relatedLinks.map(l=>{const left=getTerm(l[0]),right=getTerm(l[1]);return "<div class='relationship-box' style='margin-bottom:7px'><button class='text-button' data-select-term='"+l[0]+"'>"+esc(left.term)+"</button> → <button class='text-button' data-select-term='"+l[1]+"'>"+esc(right.term)+"</button>: "+esc(l[2])+"</div>";}).join(""):"<div class='relationship-box'>Choose another term to see its direct connections in this subtopic.</div>") + "<div class='section-kicker' style='margin-top:17px'>All topic links</div><div class='concept-chain'>" + connectionCards + "</div></section>" +
      "<aside class='term-panel'><span class='eyebrow'>Glossary entry · " + (selected?esc(selected.topic):"") + "</span>" + (selected?"<h3>"+esc(selected.term)+"</h3><p class='term-definition'>"+esc(selected.definition)+"</p><p class='term-explanation'>"+esc(selected.explanation)+"</p><div class='term-example'><b>Example.</b> "+esc(selected.example)+"</div><h4 style='margin-top:13px'>Related concepts</h4><div class='related-terms'>"+selected.related.map(id=>{const term=getTerm(id);return term?"<button class='term-chip' data-select-term='"+id+"'>"+esc(term.term)+"</button>":"";}).join("")+"</div>":"<p class='term-explanation'>Select a term to view the definition.</p>") + "</aside></div>" +
      "<div class='glossary-wrap'><div class='section-kicker'>Full glossary · " + filtered.length + " terms</div><div class='glossary-list'>" + filtered.map(t=>"<button class='glossary-item' data-open-term='"+t.id+"'><strong>"+esc(t.term)+"</strong><small>"+esc(t.topic)+"</small></button>").join("") + "</div></div>";
  }

  const diagramCatalog = [
    {topic:"2.1",title:"Demand: movement and shift",graph:"market",when:"Separate a good’s own-price change from a change in a non-price determinant.",curves:"D is willingness to buy at each price; S is willingness to sell. D1/D2 show initial and shifted demand.",points:"E1 is the initial intersection; E2 is the new market intersection.",areas:"No welfare shading is required for a basic shift.",steps:["Name the determinant.","Show the curve that changes and its direction.","Trace the new price and quantity."],mistake:"Calling a price change a shift in demand.",exam:"A rise in incomes increases demand for a normal good. Explain the likely new equilibrium."},
    {topic:"2.2",title:"Supply: movement and shift",graph:"market",when:"Explain a cost, technology, tax, subsidy or firm-number change.",curves:"S1 is initial supply; S2 shows the change. D is held fixed.",points:"E1 and E2 are before and after the supply shock.",areas:"No shaded area is required.",steps:["Identify the supply determinant.","State whether cost or productive capacity changes.","Trace equilibrium price and quantity."],mistake:"Saying a higher market price shifts supply right.",exam:"A fall in input costs affects the market for the product. Show and explain the change."},
    {topic:"2.3",title:"Competitive equilibrium and surplus",graph:"surplus",when:"Show equilibrium, consumer surplus, producer surplus and allocative efficiency.",curves:"D is marginal private benefit; S is marginal private cost when external effects are absent.",points:"E is Qd = Qs and MB = MC in the competitive model.",areas:"CS is under D and above price; PS is above S and below price. Their sum is community surplus.",steps:["Find the intersection.","Draw the market price and traded quantity.","Shade CS and PS separately."],mistake:"Claiming CS alone is maximized at equilibrium; it is combined surplus that is maximized under the model.",exam:"Use a demand-supply diagram to explain how equilibrium allocates scarce output."},
    {topic:"2.5",title:"Price elasticity of demand",graph:"elasticity",when:"Compare responsiveness or explain a price change’s effect on revenue.",curves:"A flatter D is more price elastic than a steeper D over a comparable range.",points:"A movement between two price-quantity points gives an interval elasticity.",areas:"Revenue is P × Q, shown by a rectangle when a particular price and quantity are marked.",steps:["Calculate percentage change in Qd.","Divide by percentage change in price.","Use |PED| and compare total revenue."],mistake:"Confusing slope with elasticity; a straight-line demand curve has changing PED along it.",exam:"A firm cuts price. Explain why total revenue may rise or fall."},
    {topic:"2.5",title:"Income elasticity and Engel curves",graph:"engel",when:"Classify a good as normal or inferior and compare income responsiveness.",curves:"Engel curves relate income to quantity demanded, holding other influences constant.",points:"A downward Engel relationship indicates an inferior good over that range; upward indicates a normal good.",areas:"No welfare area is required.",steps:["Identify the income range.","State whether quantity rises or falls as income rises.","Use the sign and magnitude of YED."],mistake:"Treating inferior as a judgment of quality.",exam:"Explain what a negative YED suggests about a good."},
    {topic:"2.6",title:"Price elasticity of supply",graph:"supply-elasticity",when:"Compare producer responsiveness across time or market conditions.",curves:"A flatter supply curve is more price elastic than a steeper one in the diagram.",points:"Points compare quantities offered at different prices.",areas:"No welfare area is required.",steps:["Identify the time horizon.","Consider capacity, storage and factor mobility.","Connect responsiveness to price adjustment."],mistake:"Assuming all firms can immediately expand output.",exam:"Explain why supply of a crop may be more elastic in the long run."},
    {topic:"2.7",title:"Price ceiling and price floor",graph:"policy",when:"Show a legally controlled maximum or minimum price.",curves:"D and S form the unregulated equilibrium.",points:"At a ceiling, compare Qd and Qs at the capped price; at a floor, compare Qs and Qd at the minimum.",areas:"Shortage/surplus is a horizontal quantity gap; do not shade it as welfare loss.",steps:["Mark the free-market equilibrium.","Draw the legal price and identify if binding.","Read Qd and Qs at that price."],mistake:"A ceiling above equilibrium or floor below equilibrium is non-binding.",exam:"Explain likely effects of a price support on farmers and government."},
    {topic:"2.7",title:"Indirect tax and incidence",graph:"tax",when:"Show a per-unit tax, buyer and seller prices, quantity, revenue and incidence.",curves:"D is demand; S is pre-tax supply; S+tax is the higher-cost supply schedule.",points:"Pc is buyer price; Pp is seller receipt; Q falls after tax.",areas:"Tax revenue is the rectangle tax per unit × Q after tax. The wedge is split between buyer and seller.",steps:["Shift supply up by the unit tax.","Label Pc and Pp at taxed quantity.","Shade revenue using post-tax quantity."],mistake:"Calculating revenue on the original quantity or assigning all tax burden to the legal remitter.",exam:"Explain how a tax’s incidence depends on price elasticities."},
    {topic:"2.7",title:"Subsidy and government expenditure",graph:"subsidy",when:"Show a subsidy that reduces private cost or the buyer’s effective price.",curves:"A producer subsidy shifts supply down; demand is unchanged.",points:"Buyer price tends to fall; producers receive the buyer price plus subsidy if paid per unit.",areas:"Government expenditure is subsidy per unit × subsidized quantity.",steps:["Shift supply down by subsidy amount.","Label buyer price and seller receipt.","Calculate the budget cost."],mistake:"Calling the entire producer receipt the consumer price or confusing spending with welfare gain.",exam:"Show how a subsidy can increase consumption of a good with positive external benefits."},
    {topic:"2.8",title:"Negative externality of production",graph:"externality-neg-prod",when:"Explain overproduction when producers do not bear all external costs.",curves:"MPC is private marginal cost; MSC lies above MPC by marginal external cost; MPB=MSB is demand.",points:"Qm is where MPB=MPC; Q* is where MSB=MSC.",areas:"Welfare loss lies between social benefit and social cost over Q* to Qm.",steps:["Mark market output.","Mark social optimum.","Show the external-cost wedge and welfare-loss triangle."],mistake:"Putting MSC below MPC for a negative production externality.",exam:"Use an example of pollution to show why market output exceeds Q*."},
    {topic:"2.8",title:"Negative externality of consumption",graph:"externality-neg-cons",when:"Explain overconsumption where a buyer ignores costs imposed on others.",curves:"MPB is private demand; MSB is below MPB; MSC=MPC is supply.",points:"Qm is where MPB=MPC; Q* is where MSB=MSC.",areas:"Welfare loss occurs between Q* and Qm because marginal social cost exceeds social benefit for extra units.",steps:["Draw MPB and lower MSB.","Mark the market and social outputs.","Show the welfare loss."],mistake:"Drawing MSB above MPB for a negative consumption externality.",exam:"Explain how an indirect tax could reduce overconsumption."},
    {topic:"2.8",title:"Positive externality of production",graph:"externality-pos-prod",when:"Explain underproduction when third parties benefit from production.",curves:"MPC is above MSC; demand is MPB=MSB.",points:"Market Qm is below efficient Q*.",areas:"Welfare loss is the net benefit of units between Qm and Q* that are not produced.",steps:["Draw MSC below MPC.","Mark the private market output.","Find the higher quantity where MSB=MSC."],mistake:"Treating a positive production externality as an upward shift in demand.",exam:"Show how a production subsidy may increase socially beneficial output."},
    {topic:"2.8",title:"Positive externality of consumption",graph:"externality-pos-cons",when:"Explain underconsumption when consumption benefits third parties.",curves:"MSB lies above MPB; MSC=MPC is supply.",points:"Market Qm is below socially efficient Q*.",areas:"Welfare loss is the forgone net benefit between Qm and Q*.",steps:["Draw MSB above MPB.","Find Qm using MPB=MPC.","Find Q* using MSB=MSC."],mistake:"Using the private demand curve to identify Q*.",exam:"Use vaccination or education to explain why market consumption may be too low."},
    {topic:"2.9",title:"Public good: vertical summation of benefits",graph:"public-good",when:"Show why the social marginal benefit of a public good is the sum of individuals’ willingness to pay at each quantity.",curves:"MSB is the vertical sum of individual marginal benefits; MC is marginal cost.",points:"Q* is where MSB=MC.",areas:"The graph is conceptual; the guide emphasizes non-rivalry, non-excludability and free riding, not a required standard public-good diagram.",steps:["Draw individual benefit curves.","Add willingness to pay vertically at each quantity.","Compare MSB with MC."],mistake:"Horizontally summing individual demands for a non-rival public good.",exam:"Explain why public provision may improve on private-market provision."},
    {topic:"2.10",title:"Asymmetric information: screening and signalling",graph:"information",when:"Explain adverse selection before a deal and moral hazard after a deal.",curves:"No standard market curve diagram is required; use the timeline and information gap.",points:"Before agreement: hidden type. After agreement: hidden action.",areas:"No welfare area is required.",steps:["Identify who knows more.","Place the problem before or after the contract.","Match a response to the information gap."],mistake:"Calling every information problem moral hazard.",exam:"Suggest one private or public response to asymmetric information and evaluate it."},
    {topic:"2.11",title:"Perfect competition and monopoly",graph:"market-power",when:"Compare a price-taking firm with a profit-maximizing monopolist.",curves:"Perfect competition: P=D=AR=MR. Monopoly: AR is demand, MR lies below it; MC determines output.",points:"The monopolist sets Q at MR=MC, then reads P on AR. Competitive benchmark uses P=MC.",areas:"The shaded monopoly welfare loss is foregone net surplus relative to the competitive benchmark.",steps:["Find each output where MR=MC or P=MC.","Read monopoly price on AR.","Compare P, Q and surplus."],mistake:"Setting monopoly price equal to MR.",exam:"Compare monopoly and competitive outcomes for consumers."},
    {topic:"2.11",title:"Collusive oligopoly and strategic incentives",graph:"game",when:"Explain why collusion can raise joint profit but may be unstable.",curves:"A simple payoff matrix is an illustrative strategic model, not a measured industry outcome.",points:"Each cell gives payoffs for both firms under the chosen strategies.",areas:"No welfare area is shown.",steps:["Define strategies and payoffs.","Compare each firm’s incentive when the rival cooperates.","Explain the incentive to cheat and risk of retaliation."],mistake:"Assuming firms can sustain collusion without detection or incentives to undercut.",exam:"Explain why an oligopoly may face both incentives to collude and incentives to cheat."},
    {topic:"2.12",title:"Lorenz curve and inequality",graph:"lorenz",when:"Describe how cumulative income or wealth is distributed.",curves:"The 45° line represents perfect equality; Lorenz curve plots cumulative share of population against cumulative share of income/wealth.",points:"A point such as (50%, 20%) means the bottom 50% receive 20% of the measured total.",areas:"The area between equality and the Lorenz curve underlies the Gini coefficient.",steps:["Label both axes as cumulative percentages.","Draw equality and Lorenz curves.","Compare distance from equality."],mistake:"Claiming the Lorenz curve explains why inequality exists or determines fairness.",exam:"Use a Lorenz curve to explain how inequality is represented."},
    {topic:"2.12",title:"Circular flow: factor-income distribution",graph:"circular",when:"Connect household resource ownership to factor incomes received from firms.",curves:"Households supply factors; firms pay wages, rent, interest and profit through factor markets.",points:"Arrows show flows, not quantities or welfare points.",areas:"No shaded surplus area is required.",steps:["Identify households and firms.","Trace factor services to firms.","Trace income back to households."],mistake:"Confusing income flows with wealth stocks.",exam:"Explain one reason market incomes can be distributed unequally."}
  ];

  function renderDiagrams() {
    const q = state.diagramQuery || "";
    const topic = state.diagramTopic || "all";
    const result = diagramCatalog.filter(d => (topic==="all" || d.topic===topic) && (!q || (d.title+" "+d.topic+" "+d.when+" "+d.curves+" "+d.mistake).toLowerCase().includes(q.toLowerCase())));
    return "<div class='page-heading'><div class='page-heading-copy'><span class='eyebrow'>Required diagrams + useful representations</span><h1>Interactive diagram lab</h1><p class='lede'>Choose a subtopic, change assumptions and read each curve, equilibrium and shaded area. Diagram notes distinguish required IB diagrams from conceptual representations.</p><div class='heading-meta'><span class='meta-chip'><b>" + diagramCatalog.length + "</b> diagrams / models</span><span class='meta-chip'>Interactive shifts and policy wedges</span><span class='meta-chip'>HL diagrams labeled</span></div></div></div>" +
      "<div class='toolbar'><label class='search-box'><input id='diagram-search' type='search' placeholder='Search diagram or concept…' value='" + esc(q) + "' aria-label='Search diagrams'></label><select class='filter-select' id='diagram-topic'><option value='all'>All subtopics</option>" + DATA.topics.map(t=>"<option value='"+t.id+"' "+(topic===t.id?"selected":"")+">"+t.id+" · "+esc(t.title)+"</option>").join("") + "</select><span class='result-count'>" + result.length + " diagrams</span></div>" +
      (result.length ? "<div class='diagram-grid'>" + result.map((d,i)=>renderDiagramCard(d,i)).join("") + "</div>" : "<div class='practice-empty'><strong>No diagram matches.</strong>Try a topic number, policy or curve name.</div>");
  }
  function renderDiagramCard(d, i) {
    return "<article class='diagram-card'><div class='diagram-card-head'><span class='eyebrow'>Subtopic " + esc(d.topic) + (getTopic(d.topic).level==="HL only"?" · HL":"") + "</span><h3>" + esc(d.title) + "</h3><p><b>Use in an exam:</b> " + esc(d.when) + "</p></div>" + graphWidget(d.graph, "library-" + i, false) + "<ul class='diagram-steps'>" + d.steps.map(x=>"<li>"+esc(x)+"</li>").join("") + "</ul><div class='mistake-box'><b>Common mistake:</b> " + esc(d.mistake) + "</div><div style='padding:0 14px 13px'><p class='mini-source'><b>Curves:</b> " + esc(d.curves) + "</p><p class='mini-source'><b>Points:</b> " + esc(d.points) + "</p><p class='mini-source'><b>Shaded areas:</b> " + esc(d.areas) + "</p><div class='case-note'><b>Exam application:</b> " + esc(d.exam) + "</div><div class='case-sources'><button class='text-button' data-topic='" + d.topic + "'>Open notes for " + d.topic + " →</button><button class='text-button' data-page='practice' data-practice-topic='" + d.topic + "'>Practice this topic ↗</button></div></div></article>";
  }

  function graphWidget(kind, id, compact) {
    let controls = "";
    if (kind === "market") controls = "<div class='diagram-controls'><span class='control-label'>Change:</span><div class='segmented'><button data-graph-control='shock' data-value='demand-up'>Demand ↑</button><button data-graph-control='shock' data-value='demand-down'>Demand ↓</button><button data-graph-control='shock' data-value='supply-up'>Supply ↑</button><button data-graph-control='shock' data-value='supply-down'>Supply ↓</button></div></div>";
    else if (kind === "policy") controls = "<div class='diagram-controls'><span class='control-label'>Control:</span><div class='segmented'><button data-graph-control='mode' data-value='ceiling'>Ceiling</button><button data-graph-control='mode' data-value='floor'>Floor</button></div><label class='slider-wrap'>Price <input type='range' min='24' max='76' value='35' data-graph-control='level'><output>35</output></label></div>";
    else if (kind === "tax" || kind === "subsidy") controls = "<div class='diagram-controls'><span class='control-label'>Policy:</span><div class='segmented'><button data-graph-control='mode' data-value='tax'>Tax</button><button data-graph-control='mode' data-value='subsidy'>Subsidy</button></div><label class='slider-wrap'>Per unit <input type='range' min='4' max='26' value='16' data-graph-control='level'><output>16</output></label></div>";
    else if (kind.indexOf("externality") === 0) controls = "<div class='diagram-controls'><span class='control-label'>Spillover:</span><div class='segmented'><button data-graph-control='ext' data-value='neg-prod'>Negative production</button><button data-graph-control='ext' data-value='neg-cons'>Negative consumption</button><button data-graph-control='ext' data-value='pos-prod'>Positive production</button><button data-graph-control='ext' data-value='pos-cons'>Positive consumption</button></div></div>";
    else if (kind === "engel") controls = "<div class='diagram-controls'><span class='control-label'>Good:</span><div class='segmented'><button data-graph-control='mode' data-value='necessity'>Necessity</button><button data-graph-control='mode' data-value='luxury'>Luxury</button><button data-graph-control='mode' data-value='inferior'>Inferior</button></div></div>";
    else if (kind === "market-power") controls = "<div class='diagram-controls'><span class='control-label'>Benchmark:</span><div class='segmented'><button data-graph-control='mode' data-value='competition'>Competition</button><button data-graph-control='mode' data-value='monopoly'>Monopoly</button></div></div>";
    else if (kind === "perfect-firm" || kind === "monopoly-firm") controls = "<div class='diagram-controls'><span class='control-label'>Short-run outcome:</span><div class='segmented'><button data-graph-control='firm' data-value='normal'>Normal profit</button><button data-graph-control='firm' data-value='abnormal'>Abnormal</button><button data-graph-control='firm' data-value='loss'>Loss</button></div></div>";
    else if (kind === "moncomp") controls = "<div class='diagram-controls'><span class='control-label'>Period:</span><div class='segmented'><button data-graph-control='mode' data-value='short'>Short run</button><button data-graph-control='mode' data-value='long'>Long run</button></div></div>";
    else if (kind === "lorenz") controls = "<div class='diagram-controls'><span class='control-label'>Illustrative inequality:</span><label class='slider-wrap'>Lower <input type='range' min='12' max='60' value='32' data-graph-control='inequality'> Higher <output>32</output></label></div>";
    const initialMode = kind === "policy" ? "ceiling" : (kind === "tax" ? "tax" : (kind === "subsidy" ? "subsidy" : (kind === "market-power" ? "monopoly" : (kind === "engel" ? "necessity" : (kind === "moncomp" ? "short" : "competition")))));
    const initialExt = kind === "externality-neg-cons" ? "neg-cons" : kind === "externality-pos-prod" ? "pos-prod" : kind === "externality-pos-cons" ? "pos-cons" : "neg-prod";
    const initialFirm = "normal";
    const level = kind === "policy" ? 35 : (kind === "lorenz" ? 32 : 16);
    const explanation = "";
    return "<div class='diagram-widget' data-widget='" + esc(id) + "' data-kind='" + esc(kind) + "' data-shock='demand-up' data-mode='" + initialMode + "' data-level='" + level + "' data-ext='" + initialExt + "' data-firm='" + initialFirm + "' data-inequality='32'><div class='svg-host' role='img' aria-label='Interactive economic diagram'></div>" + controls + "<div class='legend'></div><p class='diagram-explanation' aria-live='polite'>" + explanation + "</p>" + (compact ? "" : "") + "</div>";
  }

  const G = {x0:62,x1:532,y0:205,y1:22};
  function gx(q) { return G.x0 + (G.x1-G.x0) * q / 100; }
  function gy(p) { return G.y0 - (G.y0-G.y1) * p / 100; }
  function clamp(x,min,max) { return Math.max(min,Math.min(max,x)); }
  function axes(xlabel, ylabel) {
    let s = "<line class='graph-grid' x1='" + G.x0 + "' y1='" + gy(25) + "' x2='" + G.x1 + "' y2='" + gy(25) + "'/><line class='graph-grid' x1='" + G.x0 + "' y1='" + gy(50) + "' x2='" + G.x1 + "' y2='" + gy(50) + "'/><line class='graph-grid' x1='" + G.x0 + "' y1='" + gy(75) + "' x2='" + G.x1 + "' y2='" + gy(75) + "'/>";
    s += "<path class='graph-axis' d='M" + G.x0 + " " + G.y0 + " H" + G.x1 + " M" + G.x0 + " " + G.y0 + " V" + G.y1 + "'/>";
    s += "<text class='graph-label small' x='" + ((G.x0+G.x1)/2) + "' y='238' text-anchor='middle'>" + esc(xlabel || "Quantity") + "</text>";
    s += "<text class='graph-label small' x='17' y='" + ((G.y0+G.y1)/2) + "' text-anchor='middle' transform='rotate(-90 17 " + ((G.y0+G.y1)/2) + ")'>" + esc(ylabel || "Price / cost / benefit") + "</text>";
    s += "<text class='graph-label small' x='" + (G.x0-10) + "' y='" + (G.y0+4) + "' text-anchor='end'>0</text>";
    return s;
  }
  function curvePath(fn, cls, start, end, label, labelDx, labelDy) {
    let pts = [];
    for (let q = (start == null ? 0 : start); q <= (end == null ? 100 : end); q += 2) {
      let p = fn(q);
      pts.push((pts.length ? "L" : "M") + gx(q).toFixed(1) + " " + gy(p).toFixed(1));
    }
    let d = "<path class='graph-curve " + cls + "' d='" + pts.join(" ") + "'/>";
    if (label) {
      const q = 84, p = fn(q);
      d += "<text class='graph-label' x='" + clamp(gx(q)+(labelDx||7),G.x0,G.x1-4) + "' y='" + clamp(gy(p)+(labelDy||-5),G.y1+4,G.y0-2) + "'>" + esc(label) + "</text>";
    }
    return d;
  }
  function dot(q,p,name) {
    return "<circle class='graph-dot' cx='"+gx(q).toFixed(1)+"' cy='"+gy(p).toFixed(1)+"' r='4'/><text class='graph-label equilibrium' x='"+(gx(q)+7).toFixed(1)+"' y='"+(gy(p)-7).toFixed(1)+"'>"+esc(name)+"</text>";
  }
  function guide(q,p) {
    return "<line class='graph-grid' x1='"+gx(q).toFixed(1)+"' y1='"+gy(p).toFixed(1)+"' x2='"+gx(q).toFixed(1)+"' y2='"+G.y0+"'/><line class='graph-grid' x1='"+G.x0+"' y1='"+gy(p).toFixed(1)+"' x2='"+gx(q).toFixed(1)+"' y2='"+gy(p).toFixed(1)+"'/>";
  }
  function polygonBetween(topFn,bottomFn,qA,qB,cls) {
    const points = [];
    for(let q=qA;q<=qB;q+=2) points.push(gx(q).toFixed(1)+","+gy(topFn(q)).toFixed(1));
    if((qB-qA)%2!==0) points.push(gx(qB).toFixed(1)+","+gy(topFn(qB)).toFixed(1));
    for(let q=qB;q>=qA;q-=2) points.push(gx(q).toFixed(1)+","+gy(bottomFn(q)).toFixed(1));
    if((qB-qA)%2!==0) points.push(gx(qA).toFixed(1)+","+gy(bottomFn(qA)).toFixed(1));
    return "<polygon class='"+cls+"' points='"+points.join(" ")+"'/>";
  }
  function svgWrap(content,label) {
    return "<svg viewBox='0 0 580 255' role='img' aria-label='"+esc(label || "Economic diagram")+"'>"+content+"</svg>";
  }
  function getGraphState(widget) {
    return {kind:widget.dataset.kind,shock:widget.dataset.shock,mode:widget.dataset.mode,level:Number(widget.dataset.level||16),ext:widget.dataset.ext,firm:widget.dataset.firm,inequality:Number(widget.dataset.inequality||32)};
  }
  function refreshGraphWidgets() { $$(".diagram-widget").forEach(renderGraphWidget); }
  function renderGraphWidget(widget) {
    const st = getGraphState(widget);
    const host = $(".svg-host",widget);
    host.innerHTML = graphSvg(st);
    $(".diagram-explanation",widget).textContent = graphText(st);
    const legend = $(".legend",widget);
    if(legend) legend.innerHTML = graphLegend(st);
    $$("[data-graph-control]",widget).forEach(control=>{
      const attr=control.dataset.graphControl, value=control.type==="range"?String(st[attr==="level"?"level":"inequality"]):control.dataset.value;
      if(control.type==="range"){
        control.value=value;
        const output=control.parentElement.querySelector("output");
        if(output) output.textContent=value;
      } else control.classList.toggle("active",control.dataset.value===st[attr]);
    });
  }
  function graphLegend(s) {
    const items = s.kind.indexOf("externality")===0 ? [["#2c7881","Private benefit"],["#c68944","Private cost"],["#b85e58","Social marginal curve"],["welfare","Welfare loss"]] :
      s.kind==="tax"||s.kind==="subsidy" ? [["#2c7881","Demand"],["#c68944","Original supply"],["#8a7395","After policy"],["#6d648e","Tax / subsidy wedge"]] :
      s.kind==="policy" ? [["#2c7881","Demand"],["#c68944","Supply"],["#6d648e","Legal price"]] :
      s.kind==="market"||s.kind==="surplus" ? [["#2c7881","Demand"],["#c68944","Supply"],["#8a7395","Shifted curve"]] :
      s.kind==="lorenz" ? [["#8a7395","Lorenz curve"],["#657f76","Line of equality"]] :
      s.kind==="market-power"||s.kind.indexOf("firm")>=0||s.kind==="moncomp"||s.kind==="natural" ? [["#2c7881","AR / P"],["#c68944","MC"],["#8a7395","MR"],["welfare","Profit / loss"]] :
      s.kind==="public-good" ? [["#2c7881","MSB"],["#8a7395","Individual MB"],["#c68944","MC"]] :
      s.kind==="elasticity"||s.kind==="supply-elasticity" ? [["#2c7881","More elastic"],["#c68944","More inelastic"]] : [];
    return items.map(it=>{
      const cls=it[0]==="welfare"?"red":"";
      const style=it[0]==="welfare"?"":" style='border-color:"+it[0]+"'";
      return "<span class='legend-item'><i class='legend-line "+cls+"'"+style+"></i>"+esc(it[1])+"</span>";
    }).join("");
  }
  function graphText(s) {
    if(s.kind==="market") return s.shock==="demand-up"?"Demand rises: D shifts right, so equilibrium price and quantity rise with supply unchanged.":s.shock==="demand-down"?"Demand falls: D shifts left, so equilibrium price and quantity fall with supply unchanged.":s.shock==="supply-up"?"Supply rises: S shifts right/down, so equilibrium price falls and quantity rises.":"Supply falls: S shifts left/up, so equilibrium price rises and quantity falls.";
    if(s.kind==="surplus") return "At E, Qd = Qs and marginal private benefit equals marginal private cost. Consumer surplus and producer surplus are distinct areas; their sum is maximized in the competitive no-externality model.";
    if(s.kind==="policy") return s.mode==="ceiling"?"A binding ceiling below equilibrium creates a shortage: Qd exceeds Qs at the legal price.":"A binding floor above equilibrium creates a surplus: Qs exceeds Qd at the legal price.";
    if(s.kind==="tax"||s.kind==="subsidy") return s.mode==="tax"?"A per-unit tax raises the buyer price and lowers the seller receipt. Quantity falls; the rectangle is tax revenue on post-tax sales.":"A per-unit subsidy lowers the buyer price and raises the producer receipt. Quantity rises; the wedge times units is government expenditure.";
    if(s.kind.indexOf("externality")===0) return s.ext==="neg-prod"?"Negative production externality: MSC lies above MPC. The market overproduces (Qm > Q*); the shaded triangle is net social surplus lost.":s.ext==="neg-cons"?"Negative consumption externality: MSB lies below MPB. The market overconsumes (Qm > Q*); the shaded triangle is net social surplus lost.":s.ext==="pos-prod"?"Positive production externality: MSC lies below MPC. The market underproduces (Qm < Q*); extra output between Qm and Q* has positive net social benefit.":"Positive consumption externality: MSB lies above MPB. The market underconsumes (Qm < Q*); extra consumption between Qm and Q* has positive net social benefit.";
    if(s.kind==="elasticity") return "The flatter demand curve is more price elastic over a comparable range. Total revenue still depends on both price and quantity; use rectangles or PED to determine the change.";
    if(s.kind==="supply-elasticity") return "The flatter supply curve is more price elastic: quantity supplied changes more for a given percentage price change.";
    if(s.kind==="ped-line") return "Slope is constant on a straight line, but PED changes because the ratio of price to quantity changes. At the midpoint |PED| = 1.";
    if(s.kind==="ped-forms") return "The horizontal and vertical curves are theoretical limits. The hyperbola shows constant total expenditure and unit PED.";
    if(s.kind==="pes-forms") return "A vertical supply curve is perfectly inelastic; a horizontal supply curve is perfectly elastic. A line through the origin illustrates unit PES.";
    if(s.kind==="revenue") return "Each shaded rectangle is P × Q. The two examples use different ranges: a price rise lowers revenue with elastic demand and raises revenue with inelastic demand.";
    if(s.kind==="engel") return s.mode==="inferior"?"An inferior good’s Engel curve slopes down over the illustrated range: quantity demanded falls as income rises.":"An upward Engel curve shows a normal good. Luxury-like demand rises more than proportionally over the illustrated range; a necessity rises less than proportionally.";
    if(s.kind==="nudge") return "A default changes the path a decision-maker encounters first while options remain available. The diagram shows a choice process, not a market equilibrium.";
    if(s.kind==="public-good") return "For a non-rival public good, add individual willingness to pay vertically at each quantity to obtain MSB; efficient provision is where MSB = MC.";
    if(s.kind==="information") return "Before agreement, hidden characteristics can create adverse selection. After agreement, hidden actions can create moral hazard. Match screening, signalling or disclosure to the timing.";
    if(s.kind==="market-power") return s.mode==="competition"?"Competitive benchmark: the market price is given to the firm. In the simplified comparison, output expands until P = MC.":"Monopoly: choose Q where MR = MC, then read price on AR. Relative to the competitive benchmark, this illustration shows higher price and lower quantity.";
    if(s.kind==="perfect-firm") return "A competitive firm chooses output where P = MR = MC. In the short run, compare AR with AC at that output to identify profit, normal profit or loss.";
    if(s.kind==="monopoly-firm") return "A monopolist chooses Q where MR = MC, then reads price from AR. The gap between AR and AC at that Q determines profit status.";
    if(s.kind==="moncomp") return s.mode==="short"?"In the short run, differentiated products can let a monopolistically competitive firm earn abnormal profit or a loss.":"In the long-run model, entry/exit shifts each firm’s demand until AR is tangent to AC; firms earn normal profit, but P can remain above MC.";
    if(s.kind==="natural") return "A natural monopoly arises when one firm’s long-run average cost falls over the market’s relevant output range because fixed network costs are large.";
    if(s.kind==="flow") return "Policy works through different channels. A tax changes relative prices, regulation sets a rule, information changes knowledge, and permits cap total allowed emissions while allowing trade.";
    if(s.kind==="game") return "Illustrative payoffs: if a rival cooperates, an individual firm can gain by undercutting. Repeated interaction, enforcement and trust affect whether collusion persists.";
    if(s.kind==="lorenz") return "The Lorenz curve lies below the equality line. Moving the slider bows the illustrative curve farther from equality; this shows inequality, not its causes or fairness.";
    if(s.kind==="circular") return "Households supply factors to firms and receive factor incomes. Different ownership of productive resources can generate different income flows; income and wealth remain distinct.";
    return "Diagram is an economic representation. Read the axes, identify the curve relationship and state the assumptions before drawing a conclusion.";
  }
  function graphSvg(s) {
    if(s.kind==="market") return marketSvg(s);
    if(s.kind==="surplus") return surplusSvg();
    if(s.kind==="policy") return policySvg(s);
    if(s.kind==="tax"||s.kind==="subsidy") return taxSvg(s);
    if(s.kind.indexOf("externality")===0) return externalitySvg(s);
    if(s.kind==="elasticity") return elasticitySvg();
    if(s.kind==="supply-elasticity") return supplyElasticitySvg();
    if(s.kind==="ped-line") return pedLineSvg();
    if(s.kind==="ped-forms") return pedFormsSvg();
    if(s.kind==="pes-forms") return pesFormsSvg();
    if(s.kind==="revenue") return revenueSvg();
    if(s.kind==="engel") return engelSvg(s);
    if(s.kind==="nudge") return flowSvg(["Options presented","Default selected","Stay or opt out"],["Information","Attention","Choice"]);
    if(s.kind==="public-good") return publicGoodSvg();
    if(s.kind==="information") return informationSvg();
    if(s.kind==="market-power") return marketPowerSvg(s);
    if(s.kind==="perfect-firm") return firmSvg(s,false);
    if(s.kind==="monopoly-firm") return firmSvg(s,true);
    if(s.kind==="moncomp") return moncompSvg(s);
    if(s.kind==="natural") return naturalSvg();
    if(s.kind==="flow") return policyFlowSvg(s.kind);
    if(s.kind==="game") return gameSvg();
    if(s.kind==="lorenz") return lorenzSvg(s);
    if(s.kind==="circular") return circularSvg();
    return svgWrap(axes() + curvePath(q=>90-.7*q,"curve-demand",0,100,"D") + curvePath(q=>10+.65*q,"curve-supply",0,100,"S"),"Demand and supply");
  }

  function marketSvg(s) {
    let bD=90,mD=-.7,bS=8,mS=.65, mode=s.shock;
    let d1=q=>bD+mD*q, s1=q=>bS+mS*q, d2=d1, s2=s1;
    if(mode==="demand-up") d2=q=>bD+12+mD*q;
    if(mode==="demand-down") d2=q=>bD-12+mD*q;
    if(mode==="supply-up") s2=q=>bS-11+mS*q;
    if(mode==="supply-down") s2=q=>bS+11+mS*q;
    const intersects=(d,sv)=>{const q=(d(0)-sv(0))/(.65+.7);return [q,d(q)];};
    let [q1,p1]=intersects(d1,s1),[q2,p2]=intersects(d2,s2);
    let shifted=mode.startsWith("demand")?curvePath(d1,"curve-muted",0,100,"D₁",0,-7)+curvePath(d2,"curve-demand",0,100,"D₂",0,-7)+curvePath(s1,"curve-supply",0,100,"S",0,-7):curvePath(d1,"curve-demand",0,100,"D",0,-7)+curvePath(s1,"curve-muted",0,100,"S₁",0,-7)+curvePath(s2,"curve-supply",0,100,"S₂",0,-7);
    let out=axes("Quantity","Price")+shifted;
    out+=guide(q1,p1)+guide(q2,p2)+dot(q1,p1,"E₁")+dot(q2,p2,"E₂");
    return svgWrap(out,"Demand and supply with an interactive curve shift");
  }
  function surplusSvg() {
    const d=q=>90-.7*q, sv=q=>8+.65*q, q=(90-8)/1.35,p=d(q);
    let out=axes("Quantity","Price")+polygonBetween(d,()=>p,0,q,"graph-fill-cs")+polygonBetween(()=>p,sv,0,q,"graph-fill-ps")+curvePath(d,"curve-demand",0,100,"D")+curvePath(sv,"curve-supply",0,100,"S")+guide(q,p)+dot(q,p,"E");
    out+="<text class='graph-label small' x='"+gx(q*.35)+"' y='"+gy((p+d(q*.35))/2)+"'>CS</text><text class='graph-label small' x='"+gx(q*.38)+"' y='"+gy((p+sv(q*.38))/2)+"'>PS</text>";
    return svgWrap(out,"Competitive equilibrium showing consumer and producer surplus");
  }
  function policySvg(s) {
    const d=q=>90-.7*q, sv=q=>8+.65*q, q0=(90-8)/1.35,p0=d(q0), p=Number(s.level||35);
    const qd=clamp((90-p)/.7,0,100), qs=clamp((p-8)/.65,0,100);
    const binding=s.mode==="ceiling"?p<p0:p>p0;
    let out=axes("Quantity","Price")+curvePath(d,"curve-demand",0,100,"D")+curvePath(sv,"curve-supply",0,100,"S")+guide(q0,p0)+dot(q0,p0,"E₀");
    out+="<line x1='"+G.x0+"' y1='"+gy(p)+"' x2='"+G.x1+"' y2='"+gy(p)+"' stroke='#6d648e' stroke-width='2' stroke-dasharray='5 4'/><text class='graph-label' x='"+(G.x1-2)+"' y='"+(gy(p)-7)+"' text-anchor='end'>"+(s.mode==="ceiling"?"Pmax":"Pmin")+"</text>";
    if(binding){
      const lo=Math.min(qd,qs),hi=Math.max(qd,qs);
      out+="<rect class='graph-fill-policy' x='"+gx(lo)+"' y='"+(gy(p)-5)+"' width='"+(gx(hi)-gx(lo))+"' height='10' rx='3'/><line class='graph-grid' x1='"+gx(qd)+"' y1='"+gy(p)+"' x2='"+gx(qd)+"' y2='"+G.y0+"'/><line class='graph-grid' x1='"+gx(qs)+"' y1='"+gy(p)+"' x2='"+gx(qs)+"' y2='"+G.y0+"'/><text class='graph-label small' x='"+gx(qd)+"' y='"+(G.y0+17)+"' text-anchor='middle'>Qd</text><text class='graph-label small' x='"+gx(qs)+"' y='"+(G.y0+17)+"' text-anchor='middle'>Qs</text>";
      out+="<text class='graph-label small' x='"+((gx(qd)+gx(qs))/2)+"' y='"+(gy(p)-10)+"' text-anchor='middle'>"+(s.mode==="ceiling"?"shortage":"surplus")+"</text>";
    } else out+="<text class='graph-label small' x='"+G.x1+"' y='"+(gy(p)+14)+"' text-anchor='end'>Non-binding control</text>";
    return svgWrap(out,"Price control showing equilibrium and quantity gap");
  }
  function taxSvg(s) {
    const demand=q=>90-.8*q, supply=q=>10+.6*q, t=Number(s.level||16), tax=s.mode!=="subsidy";
    const q0=80/1.4,p0=demand(q0);
    const q=clamp((80+(tax?-t:t))/1.4,0,100);
    const buyer=demand(q),seller=tax?buyer-t:buyer+t;
    const policySupply=tax?(x=>10+t+.6*x):(x=>10-t+.6*x);
    let out=axes("Quantity","Price")+curvePath(demand,"curve-demand",0,100,"D")+curvePath(supply,"curve-supply",0,100,"S₀")+curvePath(policySupply,"curve-alt",0,100,tax?"S+tax":"S−sub")+guide(q0,p0)+dot(q0,p0,"E₀");
    const qA=Math.min(q,q0),qB=Math.max(q,q0);
    out+=polygonBetween(demand,supply,qA,qB,"graph-fill-welfare");
    out+="<rect class='"+(tax?"graph-fill-policy":"graph-fill-ps")+"' x='"+G.x0+"' y='"+gy(Math.max(buyer,seller))+"' width='"+(gx(q)-G.x0)+"' height='"+Math.abs(gy(buyer)-gy(seller))+"' rx='1'/>";
    out+="<line class='graph-grid' x1='"+gx(q)+"' y1='"+gy(buyer)+"' x2='"+gx(q)+"' y2='"+gy(seller)+"'/><line class='graph-grid' x1='"+gx(q)+"' y1='"+gy(buyer)+"' x2='"+gx(q)+"' y2='"+G.y0+"'/><circle class='graph-dot' cx='"+gx(q)+"' cy='"+gy(buyer)+"' r='3.5'/><text class='graph-label small' x='"+(G.x0+9)+"' y='"+(gy(Math.max(buyer,seller))+12)+"'>"+(tax?"revenue":"budget cost")+"</text><text class='graph-label small' x='"+(gx(q)+7)+"' y='"+(gy(buyer)-4)+"'>Pc</text><text class='graph-label small' x='"+(gx(q)+7)+"' y='"+(gy(seller)+12)+"'>"+(tax?"Pp":"Pproducer")+"</text><text class='graph-label equilibrium' x='"+(gx(q)+5)+"' y='"+(G.y0-5)+"'>Q₁</text><text class='graph-label small' x='"+gx((qA+qB)/2)+"' y='"+(gy(demand((qA+qB)/2))+13)+"' text-anchor='middle'>DWL*</text>";
    return svgWrap(out,tax?"Indirect tax wedge and revenue":"Subsidy wedge and government expenditure");
  }
  function externalitySvg(s) {
    const type=s.ext||"neg-prod";
    const mpb0=type==="neg-cons"?77:(type==="pos-cons"?82:88);
    const msb0=type==="neg-cons"?64:(type==="pos-cons"?94:88);
    const mpc0=type==="pos-prod"?25:9;
    const msc0=type==="neg-prod"?25:(type==="pos-prod"?9:9);
    const mpb=q=>mpb0-.68*q, msb=q=>msb0-.68*q, mpc=q=>mpc0+.62*q, msc=q=>msc0+.62*q;
    const qM=clamp((mpb0-mpc0)/1.3,0,100);
    const qStar=clamp((msb0-msc0)/1.3,0,100);
    const over=qM>qStar;
    const qA=Math.min(qM,qStar),qB=Math.max(qM,qStar);
    const top=over?(q)=>Math.max(msb(q),msc(q)):(q)=>Math.max(msb(q),msc(q));
    const bottom=q=>Math.min(msb(q),msc(q));
    let out=axes("Quantity","Cost / benefit")+polygonBetween(top,bottom,qA,qB,"graph-fill-welfare");
    out+=curvePath(mpb,"curve-demand",0,100,"MPB")+curvePath(mpc,"curve-supply",0,100,"MPC");
    if(Math.abs(mpb0-msb0)>.1) out+=curvePath(msb,"curve-social",0,100,"MSB");
    if(Math.abs(mpc0-msc0)>.1) out+=curvePath(msc,"curve-social",0,100,"MSC");
    out+=guide(qM,mpb(qM))+guide(qStar,msb(qStar))+dot(qM,mpb(qM),"Qm")+dot(qStar,msb(qStar),"Q*");
    out+="<text class='graph-label small' x='"+gx((qA+qB)/2)+"' y='"+gy((top((qA+qB)/2)+bottom((qA+qB)/2))/2)+"' text-anchor='middle'>welfare loss</text>";
    return svgWrap(out,"Private and social costs or benefits with market and efficient output");
  }
  function elasticitySvg() {
    const dElastic=q=>88-.35*q, dInelastic=q=>94-1.15*q;
    let out=axes("Quantity demanded","Price")+curvePath(dElastic,"curve-demand",0,100,"D elastic",0,-7)+curvePath(dInelastic,"curve-supply",0,78,"D inelastic",0,12);
    out+="<line x1='"+gx(48)+"' y1='"+gy(72)+"' x2='"+gx(48)+"' y2='"+G.y0+"' class='graph-grid'/>";
    return svgWrap(out,"Relatively elastic and inelastic demand curves");
  }
  function supplyElasticitySvg() {
    const elastic=q=>8+.36*q, inelastic=q=>3+1.02*q;
    let out=axes("Quantity supplied","Price")+curvePath(elastic,"curve-demand",0,100,"S elastic")+curvePath(inelastic,"curve-supply",0,92,"S inelastic");
    return svgWrap(out,"Relatively elastic and inelastic supply curves");
  }
  function polyPath(points) { return points.map((pt,i)=>(i?"L":"M")+pt[0].toFixed(1)+" "+pt[1].toFixed(1)).join(" "); }
  function engelSvg(s) {
    let frame=axes("Income","Quantity demanded");
    const x0=G.x0, x1=G.x1, y0=G.y0, y1=G.y1, pts=[];
    for(let i=0;i<=32;i++){let u=i/32, x=x0+(x1-x0)*u;let v=s.mode==="inferior" ? .82*u-.42*u*u : s.mode==="luxury" ? Math.pow(u,1.45) : Math.pow(u,.72);let y=y0-(y0-y1)*v;pts.push([x,y]);}
    frame+="<path class='graph-curve curve-demand' d='"+polyPath(pts)+"'/><text class='graph-label' x='"+(x1-40)+"' y='"+(pts[27][1]-10)+"'>"+(s.mode==="inferior"?"Inferior":s.mode==="luxury"?"Income-elastic":"Necessity")+"</text>";
    return svgWrap(frame,"Engel curve for an income response");
  }
  function flowSvg(nodes,labels) {
    const boxes=nodes.map((n,i)=>{let x=45+i*170;return "<rect x='"+x+"' y='84' width='135' height='54' rx='9' fill='#edf4ee' stroke='#cdded3'/><text class='graph-label' x='"+(x+67)+"' y='108' text-anchor='middle'>"+esc(n)+"</text><text class='graph-label small' x='"+(x+67)+"' y='125' text-anchor='middle'>"+esc(labels[i]||"")+"</text>";}).join("");
    const arrows="<path d='M180 111 H211 M350 111 H381' stroke='#6e9d8d' stroke-width='2' marker-end='url(#arr)'/><defs><marker id='arr' markerWidth='7' markerHeight='7' refX='5' refY='3.5' orient='auto'><path d='M0 0L7 3.5L0 7Z' fill='#6e9d8d'/></marker></defs>";
    return svgWrap("<text class='graph-label small' x='290' y='48' text-anchor='middle'>Choice process · illustrative, no price or quantity axes</text>"+boxes+arrows,"Choice architecture process diagram");
  }
  function publicGoodSvg() {
    const mbA=q=>60-.55*q, mbB=q=>38-.35*q, msb=q=>98-.9*q, mc=q=>16+.55*q, q=(98-16)/1.45, p=msb(q);
    let out=axes("Quantity of public good","Marginal willingness to pay / cost")+polygonBetween(msb,mc,0,q,"graph-fill-cs")+curvePath(mbA,"curve-alt",0,100,"MB A")+curvePath(mbB,"curve-muted",0,100,"MB B")+curvePath(msb,"curve-demand",0,100,"MSB = MB A + MB B")+curvePath(mc,"curve-supply",0,100,"MC")+guide(q,p)+dot(q,p,"Q*");
    return svgWrap(out,"Vertical summation of willingness to pay for a public good");
  }
  function informationSvg() {
    const items=[["Before agreement","Hidden type","Adverse selection","Disclosure · screening"],["After agreement","Hidden action","Moral hazard","Monitoring · incentives"]];
    let out="<text class='graph-label small' x='290' y='35' text-anchor='middle'>WHO KNOWS WHAT, AND WHEN?</text>";
    items.forEach((row,i)=>{let y=63+i*85;out+="<rect x='43' y='"+y+"' width='120' height='49' rx='8' fill='#f3f3ed' stroke='#e0e4da'/><text class='graph-label' x='103' y='"+(y+20)+"' text-anchor='middle'>"+row[0]+"</text><text class='graph-label small' x='103' y='"+(y+36)+"' text-anchor='middle'>"+row[1]+"</text><path d='M163 "+(y+25)+" H193' stroke='#789b8f' stroke-width='1.5' marker-end='url(#arr2)'/><rect x='198' y='"+y+"' width='130' height='49' rx='8' fill='#f8eee7' stroke='#ead8c7'/><text class='graph-label' x='263' y='"+(y+29)+"' text-anchor='middle'>"+row[2]+"</text><path d='M328 "+(y+25)+" H358' stroke='#789b8f' stroke-width='1.5' marker-end='url(#arr2)'/><rect x='363' y='"+y+"' width='164' height='49' rx='8' fill='#eaf2ed' stroke='#cfdfd5'/><text class='graph-label' x='445' y='"+(y+29)+"' text-anchor='middle'>"+row[3]+"</text>";});
    out+="<defs><marker id='arr2' markerWidth='7' markerHeight='7' refX='5' refY='3.5' orient='auto'><path d='M0 0L7 3.5L0 7Z' fill='#789b8f'/></marker></defs><text class='graph-label small' x='290' y='240' text-anchor='middle'>Match the response to the timing and information gap.</text>";
    return svgWrap(out,"Asymmetric information timeline and responses");
  }
  function marketPowerSvg(s) {
    const demand=q=>92-.75*q, mr=q=>92-1.5*q, mc=q=>10+.65*q;
    const qM=(92-10)/2.15, pM=demand(qM), qC=(92-10)/1.4, pC=demand(qC);
    let out=axes("Firm output","Price / revenue / cost");
    if(s.mode==="competition"){
      const p=50,q=(p-10)/.65;
      out+=curvePath(q=>p,"curve-demand",0,100,"P = AR = MR",0,-7)+curvePath(mc,"curve-supply",0,100,"MC");
      out+=guide(q,p)+dot(q,p,"MR=MC");
      out+="<text class='graph-label small' x='"+gx(q+9)+"' y='"+gy(p+18)+"'>Q at P = MC</text>";
    } else {
      out+=polygonBetween(q=>Math.max(demand(q),mc(q)),q=>Math.min(demand(q),mc(q)),qM,qC,"graph-fill-welfare");
      out+=curvePath(demand,"curve-demand",0,100,"AR = D")+curvePath(mr,"curve-alt",0,62,"MR")+curvePath(mc,"curve-supply",0,100,"MC");
      out+=guide(qM,mc(qM))+guide(qC,pC)+dot(qM,mc(qM),"MR=MC")+dot(qC,pC,"P=MC");
      out+="<line x1='"+gx(qM)+"' y1='"+gy(pM)+"' x2='"+gx(qM)+"' y2='"+gy(mc(qM))+"' stroke='#6d648e' stroke-dasharray='4 3'/><text class='graph-label small' x='"+(gx(qM)+7)+"' y='"+(gy(pM)-4)+"'>Pm on AR</text><text class='graph-label small' x='"+gx((qM+qC)/2)+"' y='"+gy((demand((qM+qC)/2)+mc((qM+qC)/2))/2)+"' text-anchor='middle'>Welfare loss</text>";
    }
    return svgWrap(out,"Firm diagram comparing competition and monopoly");
  }
  function firmSvg(s, monopoly) {
    const q=monopoly?(80/2.07):((55-12)/.72), mc=x=>12+.72*x, mr=monopoly?(x=>92-1.35*x):(x=>55), ar=monopoly?(x=>92-.68*x):(x=>55);
    const p=monopoly?ar(q):55;
    const normalAC=p-.011*(q-54)*(q-54);
    const acLevel=s.firm==="normal"?normalAC:s.firm==="abnormal"?(monopoly?45:43):(monopoly?75:67);
    const ac=x=>acLevel+0.011*(x-54)*(x-54);
    let out=axes("Output","Revenue / cost per unit")+curvePath(ar,"curve-demand",0,100,monopoly?"AR = D":"P = D = AR = MR")+curvePath(mr,"curve-alt",0,monopoly?75:100,monopoly?"MR":"")+curvePath(mc,"curve-supply",0,100,"MC")+curvePath(ac,"curve-muted",0,100,"AC");
    out+=guide(q,mc(q))+dot(q,mc(q),"MR=MC");
    const fillClass=s.firm==="loss"?"graph-fill-welfare":"graph-fill-ps";
    out+="<rect class='"+fillClass+"' x='"+gx(0)+"' y='"+gy(Math.max(p,ac(q)))+"' width='"+(gx(q)-gx(0))+"' height='"+Math.abs(gy(p)-gy(ac(q)))+"'/>";
    out+="<line x1='"+G.x0+"' y1='"+gy(p)+"' x2='"+gx(q)+"' y2='"+gy(p)+"' class='graph-grid'/><line x1='"+G.x0+"' y1='"+gy(ac(q))+"' x2='"+gx(q)+"' y2='"+gy(ac(q))+"' class='graph-grid'/><text class='graph-label small' x='"+(gx(q)+5)+"' y='"+(gy(p)-4)+"'>AR</text><text class='graph-label small' x='"+(gx(q)+5)+"' y='"+(gy(ac(q))+11)+"'>AC</text><text class='graph-label small' x='"+(gx(q)/2+G.x0/2)+"' y='"+(gy(Math.max(p,ac(q)))+13)+"'>"+(s.firm==="loss"?"loss":s.firm==="abnormal"?"abnormal profit":"normal profit")+"</text>";
    return svgWrap(out,monopoly?"Monopoly firm showing profit outcome":"Perfectly competitive firm showing profit outcome");
  }
  function moncompSvg(s) {
    const ar=q=>s.mode==="short"?88-.62*q:80-.6*q, mr=q=>s.mode==="short"?88-1.24*q:80-1.2*q, mc=q=>s.mode==="short"?12+.68*q:10+.2*q, ac=q=>s.mode==="short"?45+.008*(q-40)*(q-40):50-.6*(q-50)+.01*(q-50)*(q-50);
    const q=s.mode==="short"?((88-12)/1.92):50, p=ar(q);
    let out=axes("Firm output","Price / cost")+curvePath(ar,"curve-demand",0,100,"AR = D")+curvePath(mr,"curve-alt",0,70,"MR")+curvePath(mc,"curve-supply",0,100,"MC")+curvePath(ac,"curve-muted",0,100,"AC")+guide(q,mc(q))+dot(q,mc(q),"MR=MC");
    out+="<line x1='"+G.x0+"' y1='"+gy(p)+"' x2='"+gx(q)+"' y2='"+gy(p)+"' class='graph-grid'/><text class='graph-label small' x='"+(gx(q)+6)+"' y='"+(gy(p)-4)+"'>P</text>";
    if(s.mode==="long") out+="<circle cx='"+gx(q)+"' cy='"+gy(ac(q))+"' r='4' fill='#4b8a74'/><text class='graph-label small' x='"+gx(q)+"' y='"+(gy(ac(q))-10)+"' text-anchor='middle'>AR tangent to AC</text>";
    else out+="<rect class='graph-fill-ps' x='"+G.x0+"' y='"+gy(p)+"' width='"+(gx(q)-G.x0)+"' height='"+(gy(ac(q))-gy(p))+"'/>";
    return svgWrap(out,"Monopolistic competition firm in short run or long run");
  }
  function naturalSvg() {
    const lrac=q=>82-0.63*q+0.0025*q*q, demand=q=>70-.25*q;
    let out=axes("Market output","Average cost / price")+curvePath(lrac,"curve-supply",0,100,"LRAC")+curvePath(demand,"curve-demand",0,100,"Market demand")+curvePath(q=>30,"curve-muted",0,100,"Marginal cost",0,8);
    out+=dot(45,demand(45),"Market scale");
    return svgWrap(out,"Natural monopoly and falling average cost");
  }
  function gameSvg() {
    const x0=111,y0=60,w=164,h=58;
    let out="<text class='graph-label small' x='290' y='30' text-anchor='middle'>ILLUSTRATIVE PAYOFFS · FIRM A, FIRM B</text><text class='graph-label small' x='193' y='50' text-anchor='middle'>Firm B</text><text class='graph-label small' x='76' y='92' text-anchor='middle'>Firm A</text>";
    out+="<text class='graph-label small' x='"+(x0+w/2)+"' y='57' text-anchor='middle'>Cooperate</text><text class='graph-label small' x='"+(x0+w+w/2)+"' y='57' text-anchor='middle'>Compete</text><text class='graph-label small' x='96' y='"+(y0+34)+"' text-anchor='end'>Cooperate</text><text class='graph-label small' x='96' y='"+(y0+h+34)+"' text-anchor='end'>Compete</text>";
    const vals=[["10, 10","1, 12"],["12, 1","6, 6"]];
    vals.forEach((row,r)=>row.forEach((v,c)=>{let x=x0+c*w,y=y0+r*h;out+="<rect x='"+x+"' y='"+y+"' width='"+w+"' height='"+h+"' fill='"+(r===1&&c===1?"#e8f1eb":"#faf8f1")+"' stroke='#dfe3d9'/><text class='graph-label' x='"+(x+w/2)+"' y='"+(y+35)+"' text-anchor='middle'>"+v+"</text>";}));
    out+="<text class='graph-label small' x='290' y='214' text-anchor='middle'>Payoffs are hypothetical: larger value = higher profit</text>";
    return svgWrap(out,"Illustrative two-firm oligopoly payoff matrix");
  }
  function lorenzSvg(s) {
    let out=axes("Cumulative population share (%)","Cumulative income / wealth share (%)");
    const equality=q=>q, power=1+Number(s.inequality||32)/18, lorenz=q=>100*Math.pow(q/100,power);
    out+=polygonBetween(equality,lorenz,0,100,"graph-fill-welfare")+polygonBetween(lorenz,()=>0,0,100,"graph-fill-cs");
    out+=curvePath(equality,"curve-supply",0,100,"Equality",0,-8)+curvePath(lorenz,"curve-alt",0,100,"Lorenz curve",0,15);
    out+="<text class='graph-label small' x='"+gx(49)+"' y='"+gy((equality(49)+lorenz(49))/2)+"' text-anchor='middle'>A</text><text class='graph-label small' x='"+gx(73)+"' y='"+gy(lorenz(73)/2)+"' text-anchor='middle'>B</text>";
    return svgWrap(out,"Lorenz curve compared with line of equality");
  }
  function circularSvg() {
    let out="<text class='graph-label small' x='290' y='31' text-anchor='middle'>FACTORS OF PRODUCTION ↔ FACTOR INCOME</text>";
    out+="<rect x='53' y='83' width='170' height='74' rx='11' fill='#edf3ed' stroke='#d4e1d7'/><text class='graph-label' x='138' y='112' text-anchor='middle'>Households</text><text class='graph-label small' x='138' y='132' text-anchor='middle'>own factors of production</text>";
    out+="<rect x='357' y='83' width='170' height='74' rx='11' fill='#f7f1e7' stroke='#e8deca'/><text class='graph-label' x='442' y='112' text-anchor='middle'>Firms</text><text class='graph-label small' x='442' y='132' text-anchor='middle'>hire factors; produce output</text>";
    out+="<path d='M223 98 H350' stroke='#6d9c8c' stroke-width='2' marker-end='url(#ca)'/><text class='graph-label small' x='286' y='87' text-anchor='middle'>Land · labour · capital · enterprise</text>";
    out+="<path d='M357 146 H230' stroke='#c08b4d' stroke-width='2' marker-end='url(#cb)'/><text class='graph-label small' x='293' y='174' text-anchor='middle'>Rent · wages · interest · profit</text>";
    out+="<defs><marker id='ca' markerWidth='7' markerHeight='7' refX='5' refY='3.5' orient='auto'><path d='M0 0L7 3.5L0 7Z' fill='#6d9c8c'/></marker><marker id='cb' markerWidth='7' markerHeight='7' refX='5' refY='3.5' orient='auto'><path d='M0 0L7 3.5L0 7Z' fill='#c08b4d'/></marker></defs>";
    out+="<text class='graph-label small' x='290' y='220' text-anchor='middle'>Unequal ownership and factor rewards can produce unequal market incomes.</text>";
    return svgWrap(out,"Circular flow of factor services and factor income");
  }

  diagramCatalog.push(
    {topic:"2.5",title:"PED along a straight-line demand curve",graph:"ped-line",when:"Show that elasticity changes at different points even when the demand curve is a straight line.",curves:"One linear demand curve has a constant slope but changing price-to-quantity ratio.",points:"The higher-price, lower-quantity point is more elastic; the lower-price, higher-quantity point is more inelastic.",areas:"No welfare area is required.",steps:["Mark two points on the same straight line.","Compare responsiveness, not slope.","At the midpoint, |PED| = 1 for a linear demand curve."],mistake:"Assuming constant slope means constant PED.",exam:"Explain how PED changes as a consumer moves down a straight-line demand curve."},
    {topic:"2.5",title:"Theoretical degrees of PED",graph:"ped-forms",when:"Illustrate perfectly elastic, perfectly inelastic and unit-elastic demand.",curves:"Horizontal demand is perfectly elastic; vertical demand is perfectly inelastic; a rectangular hyperbola has unit elasticity at each point.",points:"The hyperbola shown uses a constant P × Q; the straight extremes are theoretical cases.",areas:"No welfare area is required.",steps:["Identify how Q responds to P.","Match the curve shape to PED.","Use the theoretical limits as benchmarks."],mistake:"Treating perfectly elastic or perfectly inelastic demand as common real-world outcomes.",exam:"Draw and label the theoretical extremes of PED."},
    {topic:"2.5",title:"Price change and total revenue",graph:"revenue",when:"Show why a price rise has different revenue effects when demand is elastic or inelastic.",curves:"Both panels show a demand curve; price and quantity define each total-revenue rectangle.",points:"TR₀ and TR₁ compare the two price–quantity combinations.",areas:"Each rectangle’s area is P × Q. For elastic demand a price rise tends to reduce TR; for inelastic demand it tends to raise TR.",steps:["Mark original and new price.","Read the resulting quantity from demand.","Compare rectangle areas."],mistake:"Using the direction of price alone to predict revenue.",exam:"A firm raises price. Explain how demand elasticity affects its total revenue."},
    {topic:"2.6",title:"Theoretical degrees of PES",graph:"pes-forms",when:"Compare elastic, inelastic, unit-elastic and theoretical limiting supply curves.",curves:"A flatter supply curve is more elastic; a vertical curve is perfectly inelastic; a horizontal curve is perfectly elastic.",points:"The diagonal through the origin illustrates unit PES when proportional changes in P and Q match.",areas:"No welfare area is required.",steps:["Compare the quantity response to price.","State the time horizon.","Use the limiting curves as benchmarks."],mistake:"Ignoring that supply elasticity depends on time and starting point.",exam:"Use a diagram to compare short-run and long-run PES."},
    {topic:"2.8",title:"Policy responses to externalities",graph:"flow",when:"Choose a policy tool that targets the source of an external cost or benefit.",curves:"This is a policy mechanism map, not a marginal-cost diagram. Taxes and subsidies change incentives; regulation sets rules; education changes information; permits set a cap and allow trading.",points:"The policy objective should be related to Q*, but the required diagram depends on the instrument and externality.",areas:"No welfare area is shown; pair this with the relevant externality diagram.",steps:["Identify the externality.","Choose the instrument and the channel it changes.","Assess measurement, monitoring, incentives and spillovers."],mistake:"Assuming every policy shifts the same curve or automatically reaches Q*.",exam:"Compare a tax with regulation or tradable permits for reducing an external cost."},
    {topic:"2.11",title:"Perfectly competitive firm: profit outcomes",graph:"perfect-firm",when:"Show P = D = AR = MR, MR = MC output and short-run profit, normal profit or loss.",curves:"Price is horizontal for the firm; MC and AC show cost conditions.",points:"Profit-maximizing output is where P = MC on the rising MC section. Compare P with AC at Q.",areas:"The rectangle between price and AC over Q is profit or loss; normal profit means AR = AC.",steps:["Draw horizontal P = AR = MR.","Find Q where P = MC.","Compare P with AC at Q."],mistake:"Confusing the market demand curve with the individual price-taking firm’s demand.",exam:"Draw a perfectly competitive firm making a short-run abnormal profit."},
    {topic:"2.11",title:"Monopoly firm: profit outcomes",graph:"monopoly-firm",when:"Show monopoly output at MR = MC and price from AR for profit, normal-profit or loss cases.",curves:"AR is the downward-sloping demand curve; MR lies below AR; MC and AC describe costs.",points:"At Qm, MR = MC; move vertically to AR to find price.",areas:"The rectangle between AR price and AC over Qm shows profit or loss.",steps:["Draw AR and MR.","Find Q where MR = MC.","Read P on AR and compare with AC."],mistake:"Setting the monopoly price equal to MR.",exam:"Show a monopolist earning abnormal profit and explain the output choice."},
    {topic:"2.11",title:"Monopolistic competition: short run and long run",graph:"moncomp",when:"Show differentiated products, short-run profit and long-run normal profit with excess capacity.",curves:"AR slopes downward because products are differentiated; MR is below AR; AC is U-shaped.",points:"Q is set at MR = MC. In long-run equilibrium AR is tangent to AC; P can remain above MC.",areas:"Short-run abnormal profit or loss is the price–AC gap over output. Long-run normal profit occurs where AR = AC.",steps:["Show short-run MR = MC and compare AR with AC.","Allow entry or exit to shift each firm’s demand.","In long run, show tangency of AR and AC."],mistake:"Claiming long-run normal profit means P = MC in monopolistic competition.",exam:"Explain why monopolistic competition can have normal profit and allocative inefficiency in the long run."},
    {topic:"2.11",title:"Natural monopoly and economies of scale",graph:"natural",when:"Explain why one network firm may have lower average cost than several firms serving the same market.",curves:"LRAC falls over the relevant range because large fixed network costs are spread across output; demand shows market scale.",points:"The relevant quantity is the market output. Regulation may be needed if the firm has pricing power.",areas:"No welfare area is shown; compare price and output with a regulated or competitive benchmark if asked.",steps:["Show falling LRAC over market demand.","Explain fixed-cost economies.","Evaluate duplication costs and monopoly pricing."],mistake:"Calling any large firm a natural monopoly without showing the cost structure.",exam:"Explain why a government may regulate or own a natural monopoly."},
    {topic:"2.11",title:"Oligopoly: collusion and incentive to cheat",graph:"game",when:"Use a payoff matrix to illustrate interdependence and strategic incentives.",curves:"The matrix is an illustrative game, not a demand or cost diagram.",points:"Each cell shows hypothetical profit payoffs for two firms choosing to cooperate or compete.",areas:"No shaded welfare area is required.",steps:["Identify each firm’s strategies.","Compare payoffs when the rival cooperates.","Explain cheating incentives and possible retaliation."],mistake:"Presenting hypothetical payoffs as evidence about a real cartel.",exam:"Explain why collusion may raise joint profit but remain unstable."}
  );

  function policyFlowSvg(kind) {
    if(kind==="flow") return flowSvg(["Externality","Choose a tool","Check the response"],["MPC ≠ MSC or MPB ≠ MSB","Price · rule · information · cap","Compare outcome with Q*"]);
    return flowSvg(["Policy instrument","Decision channel","Market response"],["Government action","Cost · benefit · choice","Q and welfare change"]);
  }
  function pedLineSvg() {
    const d=q=>96-.75*q, qHigh=19,pHigh=d(qHigh),qLow=82,pLow=d(qLow);
    let out=axes("Quantity demanded","Price")+curvePath(d,"curve-demand",0,100,"D")+guide(qHigh,pHigh)+guide(qLow,pLow)+dot(qHigh,pHigh,"A")+dot(qLow,pLow,"B");
    out+="<text class='graph-label small' x='"+(gx(qHigh)+10)+"' y='"+(gy(pHigh)+15)+"'>more elastic</text><text class='graph-label small' x='"+(gx(qLow)-4)+"' y='"+(gy(pLow)-12)+"'>more inelastic</text>";
    return svgWrap(out,"Changing price elasticity along a straight-line demand curve");
  }
  function pedFormsSvg() {
    let out=axes("Quantity demanded","Price")+curvePath(()=>52,"curve-demand",0,100,"Perfectly elastic",0,-7);
    out+="<line class='graph-curve curve-supply' x1='"+gx(52)+"' y1='"+G.y0+"' x2='"+gx(52)+"' y2='"+G.y1+"'/><text class='graph-label' x='"+(gx(52)+7)+"' y='"+gy(76)+"'>Perfectly inelastic</text>";
    const hyper=q=>2500/q;
    out+=curvePath(hyper,"curve-alt",25,100,"Unit elastic",0,14);
    return svgWrap(out,"Theoretical forms of price elasticity of demand");
  }
  function pesFormsSvg() {
    let out=axes("Quantity supplied","Price")+curvePath(()=>52,"curve-demand",0,100,"Perfectly elastic",0,-7);
    out+="<line class='graph-curve curve-supply' x1='"+gx(52)+"' y1='"+G.y0+"' x2='"+gx(52)+"' y2='"+G.y1+"'/><text class='graph-label' x='"+(gx(52)+7)+"' y='"+gy(76)+"'>Perfectly inelastic</text>";
    out+=curvePath(q=>q,"curve-alt",0,100,"Unit elastic",0,-8);
    return svgWrap(out,"Theoretical forms of price elasticity of supply");
  }
  function revenueSvg() {
    function panel(x,title,slope,cls) {
      const px=q=>x+q*1.65, py=p=>205-p*1.35, demand=q=>82-slope*q;
      const p0=title.indexOf("Elastic demand")>=0?40:20,p1=title.indexOf("Elastic demand")>=0?50:30,q0=(82-p0)/slope,q1=(82-p1)/slope;
      let str="<text class='graph-label' x='"+(x+95)+"' y='28' text-anchor='middle'>"+title+"</text><path d='M"+x+" 205 H"+(x+175)+" M"+x+" 205 V45' class='graph-axis'/>";
      str+="<path d='M"+px(0)+" "+py(demand(0))+" L"+px(90)+" "+py(demand(90))+"' class='graph-curve "+cls+"'/>";
      str+="<rect x='"+x+"' y='"+py(p0)+"' width='"+(px(q0)-x)+"' height='"+(py(0)-py(p0))+"' class='graph-fill-cs'/><rect x='"+x+"' y='"+py(p1)+"' width='"+(px(q1)-x)+"' height='"+(py(0)-py(p1))+"' class='graph-fill-policy'/>";
      str+="<line x1='"+x+"' y1='"+py(p0)+"' x2='"+px(90)+"' y2='"+py(p0)+"' class='graph-grid'/><line x1='"+x+"' y1='"+py(p1)+"' x2='"+px(90)+"' y2='"+py(p1)+"' class='graph-grid'/>";
      str+="<text class='graph-label small' x='"+(x+6)+"' y='"+(py(p0)-4)+"'>P₀</text><text class='graph-label small' x='"+(x+6)+"' y='"+(py(p1)-4)+"'>P₁</text><text class='graph-label small' x='"+(x+15)+"' y='"+(py(p1)+14)+"'>TR₁</text><text class='graph-label small' x='"+(x+15)+"' y='"+(py(p0)+14)+"'>TR₀</text>";
      return str;
    }
    return svgWrap(panel(58,"Elastic demand · price rise lowers TR",.9,"curve-demand")+panel(315,"Inelastic demand · price rise raises TR",1.3,"curve-supply"),"Total revenue rectangles under elastic and inelastic demand");
  }
  function flowSvgForKind(kind) {
    if(kind==="flow") return policyFlowSvg(kind);
    return flowSvg(["Public response","Changes incentives","New private choice"],["Tax · subsidy · regulation","Price or available options","Q may move toward Q*"]);
  }

  function showToast(message) {
    const el=$("#toast");
    el.textContent=message;
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer=window.setTimeout(()=>el.classList.remove("show"),2300);
  }
  function showProgress() {
    const complete=state.completed||[], attempted=state.attemptedTopics||[];
    const checked=Object.keys(state.practiceChecks||{}).filter(k=>state.practiceChecks[k]).length;
    $("#progress-content").innerHTML="<div class='progress-row'><span>Completed topics</span><strong>"+complete.length+" / "+DATA.topics.length+"</strong></div><div class='progress-bar'><span style='width:"+completionRate()+"%'></span></div><div class='progress-row'><span>Practice topics attempted</span><strong>"+attempted.length+" / "+DATA.topics.length+"</strong></div><div class='progress-row'><span>Questions attempted</span><strong>"+checked+" / "+DATA.questions.length+"</strong></div><div class='progress-row'><span>Current study streak</span><strong>"+streakLength()+" "+(streakLength()===1?"day":"days")+"</strong></div><div class='progress-topics'>"+DATA.topics.map(t=>"<div class='progress-topic "+(complete.includes(t.id)?"done":"")+"'><span>"+esc(t.id+" · "+t.title)+"</span><span>"+(complete.includes(t.id)?"✓":"—")+"</span></div>").join("")+"</div>";
    const dialog=$("#progress-dialog");
    if(!dialog.open) dialog.showModal();
  }
  function markAttempt(questionId) {
    const q=DATA.questions.find(item=>item.id===questionId);
    if(!q) return;
    state.practiceChecks=state.practiceChecks||{};
    state.practiceChecks[questionId]=true;
    state.attemptedTopics=Array.from(new Set((state.attemptedTopics||[]).concat(q.topic)));
    saveState();
    showToast("Practice recorded for "+q.topic+".");
    render();
  }

  document.addEventListener("click",function(event) {
    const target=event.target;
    const close=target.closest("[data-close-dialog]");
    if(close) { $("#progress-dialog").close(); return; }
    const progress=target.closest("[data-open-progress]");
    if(progress) { showProgress(); return; }
    const quizOption=target.closest("[data-quiz-option]");
    if(quizOption) {
      const quiz=quizOption.closest("[data-quiz-topic]");
      if(!quiz || quiz.dataset.locked==="true") return;
      const correct=Number(quiz.dataset.answer)===Number(quizOption.dataset.quizOption);
      quiz.dataset.locked="true";
      $$("[data-quiz-option]",quiz).forEach((button,i)=>{
        button.disabled=true;
        if(i===Number(quiz.dataset.answer)) button.classList.add("correct");
        else if(button===quizOption) button.classList.add("incorrect");
      });
      const feedback=$(".feedback",quiz);
      feedback.className="feedback "+(correct?"good":"bad");
      feedback.textContent=(correct?"Correct. ":"Not quite. ")+quiz.dataset.feedback;
      state.attemptedTopics=Array.from(new Set((state.attemptedTopics||[]).concat(quiz.dataset.quizTopic)));
      saveState();
      return;
    }
    const graphControl=target.closest("[data-graph-control]");
    if(graphControl && graphControl.type!=="range") {
      const widget=graphControl.closest("[data-widget]");
      if(widget) { widget.dataset[graphControl.dataset.graphControl]=graphControl.dataset.value; renderGraphWidget(widget); }
      return;
    }
    const complete=target.closest("[data-complete-topic]");
    if(complete) {
      const id=complete.dataset.completeTopic;
      state.completed=state.completed||[];
      state.completed=state.completed.includes(id)?state.completed.filter(x=>x!==id):state.completed.concat(id);
      saveState(); render();
      showToast(state.completed.includes(id)?"Topic marked complete.":"Completion removed.");
      return;
    }
    const selectTerm=target.closest("[data-select-term]");
    if(selectTerm) {
      state.selectedTerm=selectTerm.dataset.selectTerm;
      const term=getTerm(state.selectedTerm);
      if(term) state.mapTopic=term.topic;
      saveState(); render();
      return;
    }
    const openTermButton=target.closest("[data-open-term]");
    if(openTermButton) { openTerm(openTermButton.dataset.openTerm); return; }
    const scroll=target.closest("[data-scroll]");
    if(scroll) { const destination=$("#"+scroll.dataset.scroll); if(destination) destination.scrollIntoView({behavior:"smooth",block:"start"}); return; }
    const reveal=target.closest("[data-reveal-question]");
    if(reveal) {
      state.openQuestion=state.openQuestion===reveal.dataset.revealQuestion?"":reveal.dataset.revealQuestion;
      saveState(); render(); return;
    }
    const attempt=target.closest("[data-attempt-question]");
    if(attempt) { markAttempt(attempt.dataset.attemptQuestion); return; }
    const nav=target.closest("[data-page]");
    if(nav) {
      event.preventDefault();
      const page=nav.dataset.page;
      if(page==="learn" && !nav.dataset.topic) state.topic="";
      if(nav.dataset.mapTopic) {
        state.mapTopic=nav.dataset.mapTopic;
        const map=DATA.maps.find(m=>m.topic===state.mapTopic);
        state.selectedTerm=map?map.nodes[0]:"";
      }
      if(nav.dataset.practiceTopic) state.practiceTopic=nav.dataset.practiceTopic;
      if(nav.dataset.diagramTopic) state.diagramTopic=nav.dataset.diagramTopic;
      navigate(page,nav.dataset.topic||null,true);
      return;
    }
    const topic=target.closest("[data-topic]");
    if(topic) { navigate("learn",topic.dataset.topic,true); return; }
  });

  document.addEventListener("input",function(event) {
    const target=event.target;
    if(target.matches("[data-graph-control='level'],[data-graph-control='inequality']")) {
      const widget=target.closest("[data-widget]");
      const attr=target.dataset.graphControl;
      widget.dataset[attr==="level"?"level":"inequality"]=target.value;
      renderGraphWidget(widget);
      return;
    }
    const filters={
      "case-search":"caseQuery","diagram-search":"diagramQuery","practice-search":"practiceQuery","glossary-search":"glossaryQuery"
    };
    const key=filters[target.id];
    if(key) {
      const pos=target.selectionStart;
      state[key]=target.value;
      render();
      const next=$("#"+target.id);
      if(next) { next.focus(); if(typeof pos==="number") next.setSelectionRange(pos,pos); }
    }
  });

  document.addEventListener("change",function(event) {
    const target=event.target;
    if(target.matches("[data-graph-control='level'],[data-graph-control='inequality']")) {
      const widget=target.closest("[data-widget]");
      const attr=target.dataset.graphControl;
      widget.dataset[attr==="level"?"level":"inequality"]=target.value;
      renderGraphWidget(widget);
      return;
    }
    if(target.id==="map-topic") {
      state.mapTopic=target.value;
      const map=DATA.maps.find(m=>m.topic===target.value);
      state.selectedTerm=map?map.nodes[0]:"";
      saveState();render();return;
    }
    if(target.id==="case-country") state.caseCountry=target.value;
    if(target.id==="case-instrument") state.caseInstrument=target.value;
    if(target.id==="case-failure") state.caseFailure=target.value;
    if(target.id==="diagram-topic") state.diagramTopic=target.value;
    if(target.id==="practice-topic") state.practiceTopic=target.value;
    if(target.id==="practice-type") state.practiceType=target.value;
    if(target.id==="practice-difficulty") state.practiceDifficulty=target.value;
    if(target.matches("[data-checklist]")) {
      const qid=target.dataset.checklist, index=Number(target.dataset.check);
      state.checklists=state.checklists||{};
      const arr=state.checklists[qid]||[];
      state.checklists[qid]=target.checked?Array.from(new Set(arr.concat(index))):arr.filter(x=>x!==index);
      saveState();return;
    }
    if(target.id.startsWith("case-")||target.id.startsWith("diagram-")||target.id.startsWith("practice-")) { saveState();render(); }
  });

  $("#theme-toggle").addEventListener("click",function() {
    state.theme=state.theme==="dark"?"light":"dark";
    saveState();render();
    $("#theme-toggle").setAttribute("aria-label",state.theme==="dark"?"Switch to light color theme":"Switch to dark color theme");
  });
  $("#progress-button").addEventListener("click",showProgress);
  $("#menu-button").addEventListener("click",function() {
    const open=document.body.classList.toggle("menu-open");
    this.setAttribute("aria-expanded",String(open));
  });
  $("#scrim").addEventListener("click",function() {
    document.body.classList.remove("menu-open");
    $("#menu-button").setAttribute("aria-expanded","false");
  });
  $("#progress-dialog").addEventListener("click",function(event) {
    if(event.target===this) this.close();
  });
  $("#reset-progress").addEventListener("click",function() {
    state.completed=[];state.attemptedTopics=[];state.practiceChecks={};state.checklists={};state.days=[];state.lastDate="";
    saveState();render();showProgress();showToast("Progress reset.");
  });
  window.addEventListener("hashchange",function() {
    const parts=location.hash.replace(/^#/,"").split("/");
    const page=pageNames[parts[0]]?parts[0]:"learn";
    state.page=page;
    if(parts[0]==="learn") state.topic=parts[1]||"";
    render();
  });

  if(location.hash && location.hash.length>1) {
    const parts=location.hash.replace(/^#/,"").split("/");
    state.page=pageNames[parts[0]]?parts[0]:"learn";
    if(parts[0]==="learn") state.topic=parts[1]||"";
  } else {
    state.page="learn";
    state.topic="";
  }
  markStudy();
  saveState();
  render();
})();
