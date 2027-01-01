/* ============================================================
   THE GILDED WHEEL — app logic
   Three roulette modes (names / numbers / colors) sharing one
   physical wheel component.
   ============================================================ */

(() => {
  "use strict";

  /* ---------------- element refs ---------------- */
  const selectScreen = document.getElementById("selectScreen");
  const gameScreen    = document.getElementById("gameScreen");
  const gameTitle     = document.getElementById("gameTitle");
  const backBtn       = document.getElementById("backBtn");

  const wheelInner    = document.getElementById("wheelInner");
  const hubNumber     = document.getElementById("hubNumber");
  const spinBtn       = document.getElementById("spinBtn");
  const resultCard    = document.getElementById("resultCard");
  const resultValue   = document.getElementById("resultValue");
  const historyList   = document.getElementById("historyList");

  const namesPanel    = document.getElementById("namesPanel");
  const numbersPanel  = document.getElementById("numbersPanel");
  const colorsPanel   = document.getElementById("colorsPanel");

  const nameInput     = document.getElementById("nameInput");
  const addNameBtn    = document.getElementById("addNameBtn");
  const clearNamesBtn = document.getElementById("clearNamesBtn");
  const nameList      = document.getElementById("nameList");
  const namesHint     = document.getElementById("namesHint");

  const numberModeToggle = document.getElementById("numberModeToggle");
  const customRangeRow   = document.getElementById("customRangeRow");
  const minInput       = document.getElementById("minInput");
  const maxInput        = document.getElementById("maxInput");

  const swatchList    = document.getElementById("swatchList");

  const confettiCanvas = document.getElementById("confettiCanvas");
  const ctx = confettiCanvas.getContext("2d");

  const popupToggle   = document.getElementById("popupToggle");
  const winnerPopup   = document.getElementById("winnerPopup");
  const popupValue    = document.getElementById("popupValue");
  const popupStatus   = document.getElementById("popupStatus");
  const popupClose    = document.getElementById("popupClose");
  const popupStop     = document.getElementById("popupStop");
  const delayInput    = document.getElementById("delayInput");
  const delayValue    = document.getElementById("delayValue");
  const autoBtn       = document.getElementById("autoBtn");
  const autoStatus    = document.getElementById("autoStatus");

  const lmsToggle     = document.getElementById("lmsToggle");
  const lmsStatus     = document.getElementById("lmsStatus");
  const newRoundBtn   = document.getElementById("newRoundBtn");
  const resultEyebrow = document.getElementById("resultEyebrow");
  const popupEyebrow  = document.getElementById("popupEyebrow");

  const themeSelect   = document.getElementById("themeSelect");
  const fontInput     = document.getElementById("fontInput");
  const fontValue     = document.getElementById("fontValue");
  const soundToggle   = document.getElementById("soundToggle");

  const THEMES = {
    rainbow: ["#ff3b30", "#ff8c00", "#ffd60a", "#34c759", "#00c7ff", "#3b6bff", "#af52de", "#ff2d92"],
    candy:   ["#ff70a6", "#ffd670", "#70d6ff", "#caffbf", "#c8a2ff", "#ff9770"],
    sunset:  ["#6a0572", "#ab2567", "#e63946", "#f77f00", "#fcbf49"],
    ocean:   ["#03045e", "#0077b6", "#00b4d8", "#90e0ef", "#2a9d8f"]
  };

  // dark text on light slices, white text on dark ones
  function textColor(hex){
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? "#040611" : "#ffffff";
  }

  /* ---------------- state ---------------- */
  const out = new Set();         // positions knocked out in last man standing
  let autoRolling = false;
  let autoTimer = null;          // countdown between auto spins
  let pendingSpin = null;        // transitionend handler of the running spin
  let isEditingName = false;
  let currentMode = null;        // 'names' | 'numbers' | 'colors'
  let currentRotation = 0;       // cumulative wheel rotation, degrees
  let isSpinning = false;
  let numberSubmode = "classic"; // 'classic' | 'custom'

  let names = [];

  const COLORS = [
    { name: "Red",    hex: "#ff3b30" },
    { name: "Yellow", hex: "#f4d03f" },
    { name: "Green",  hex: "#2ecc71" },
    { name: "Blue",   hex: "#3b82f6" },
    { name: "Purple", hex: "#8e44ad" },
    { name: "Orange", hex: "#ff8c00" },
    { name: "Pink",   hex: "#ff5e7a" },
    { name: "Cyan",   hex: "#00c7ff" }
  ];

  // Classic roulette wheel order for 0 through 10
  const EURO_ORDER = [0,1,2,3,4,5,6,7,8,9,10];
  const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

  function numberColor(n){
    if (n === 0) return "#00875a";              // green
    return RED_NUMBERS.has(n) ? "#d6195e" : "#111a33"; // red / black
  }

  // Assigns colors from `palette` to `count` slots so that no two
  // neighboring slots share a color — including the seam where the
  // last slice wraps back around to touch the first one.
  function assignColorsNoAdjacent(count, palette){
    if (count <= 0) return [];
    const colors = [];
    for (let i = 0; i < count; i++){
      const prev = colors[i - 1];
      let candidate = palette[i % palette.length];
      if (candidate === prev){
        candidate = palette.find(c => c !== prev) || candidate;
      }
      colors.push(candidate);
    }
    // fix the wraparound seam between the last slice and the first
    if (count > 1 && colors[count - 1] === colors[0]){
      const prev = colors[count - 2];
      const next = colors[0];
      const alt = palette.find(c => c !== prev && c !== next);
      if (alt) colors[count - 1] = alt;
    }
    return colors;
  }

  /* ---------------- mode selection ---------------- */
  document.querySelectorAll(".plaque").forEach(btn => {
    btn.addEventListener("click", () => openMode(btn.dataset.mode));
  });

  backBtn.addEventListener("click", closeMode);

  function openMode(mode){
    autoStatus.textContent = "";
    currentMode = mode;
    out.clear();
    selectScreen.hidden = true;
    gameScreen.hidden = false;

    namesPanel.hidden   = mode !== "names";
    numbersPanel.hidden = mode !== "numbers";
    colorsPanel.hidden  = mode !== "colors";

    const titles = { names: "Names Table", numbers: "Numbers Table", colors: "Colors Table" };
    gameTitle.textContent = titles[mode];

    resultCard.hidden = true;
    hubNumber.textContent = "?";
    hubNumber.style.fontSize = "";
    currentRotation = 0;
    wheelInner.style.transition = "none";
    wheelInner.style.transform = "rotate(0deg)";
    // force reflow so the next transition re-enables cleanly
    void wheelInner.offsetHeight;
    wheelInner.style.transition = "";

    if (mode === "names") {
      renderNameList();
      nameInput.focus();
    }
    if (mode === "colors") renderSwatches();

    markOut();
    rebuildWheel();
    updateSpinAvailability();
  }

  function closeMode(){
    stopAuto();
    closePopup();
    // cancel a spin that is still running, so the next table isn't stuck
    if (pendingSpin){
      wheelInner.removeEventListener("transitionend", pendingSpin);
      pendingSpin = null;
      stopDrumRoll();
      setSpinning(false);
    }
    gameScreen.hidden = true;
    selectScreen.hidden = false;
    currentMode = null;
  }

  /* ---------------- NAMES panel ---------------- */
  addNameBtn.addEventListener("click", addName);
  clearNamesBtn.addEventListener("click", clearNames);
  nameInput.addEventListener("keydown", e => { if (e.key === "Enter") addName(); });

  function addName(){
    if (isSpinning) return;
    const val = nameInput.value.trim();
    if (!val) return;
    if (names.length >= 24){
      namesHint.textContent = "That's plenty of guests for one wheel (24 max).";
      return;
    }
    names.push(val);
    out.clear();
    nameInput.value = "";
    renderNameList();
    rebuildWheel();
    updateSpinAvailability();
  }

  function removeName(idx){
    names.splice(idx, 1);
    out.clear();
    renderNameList();
    rebuildWheel();
    updateSpinAvailability();
  }

  function clearNames(){
    names = [];
    out.clear();
    renderNameList();
    rebuildWheel();
    updateSpinAvailability();
  }

  function renderNameList(){
    isEditingName = false;
    nameList.innerHTML = "";
    names.forEach((n, idx) => {
      const li = document.createElement("li");
      li.className = "chip";

      const label = document.createElement("button");
      label.type = "button";
      label.className = "chip__name";
      label.title = "Click to edit";

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "chip__remove";
      rm.textContent = "×";
      rm.addEventListener("click", () => removeName(idx));

      const showName = () => {
        label.textContent = `${names[idx]} ✎`;
        label.setAttribute("aria-label", `Edit ${names[idx]}`);
        rm.setAttribute("aria-label", `Remove ${names[idx]}`);
      };
      showName();
      label.addEventListener("click", () => editName(idx, label, showName));

      li.append(label, rm);
      nameList.appendChild(li);
    });
    markOut();
    clearNamesBtn.disabled = names.length === 0 || isSpinning;
    namesHint.textContent = names.length < 2
      ? "Add at least two names to spin."
      : `${names.length} names on the wheel. Click a name to edit it.`;
  }

  // Swaps the chip's name for a text box. Enter or clicking away saves,
  // Escape cancels, and an empty box keeps the old name.
  function editName(idx, label, showName){
    if (isSpinning) return;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "chip__edit";
    input.maxLength = 20;
    input.value = names[idx];
    input.setAttribute("aria-label", "Edit name");
    label.replaceWith(input);
    isEditingName = true;
    input.focus();
    input.select();

    let done = false;
    const finish = save => {
      if (done) return;
      done = true;
      isEditingName = false;
      const val = input.value.trim();
      if (save && val) names[idx] = val;
      input.replaceWith(label);
      showName();
      rebuildWheel();
    };
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", e => {
      if (e.key === "Enter"){ e.preventDefault(); finish(true); label.focus(); }
      if (e.key === "Escape"){ finish(false); label.focus(); }
    });
  }

  /* ---------------- NUMBERS panel ---------------- */
  numberModeToggle.addEventListener("click", e => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn) return;
    numberSubmode = btn.dataset.numbermode;
    out.clear();
    numberModeToggle.querySelectorAll(".toggle-btn").forEach(b =>
      b.classList.toggle("is-active", b === btn)
    );
    customRangeRow.hidden = numberSubmode !== "custom";
    rebuildWheel();
    updateSpinAvailability();
  });

  [minInput, maxInput].forEach(inp => inp.addEventListener("change", () => {
    if (numberSubmode === "custom"){
      out.clear();
      rebuildWheel();
      updateSpinAvailability();
    }
  }));

  /* ---------------- COLORS panel ---------------- */
  function renderSwatches(){
    swatchList.innerHTML = "";
    COLORS.forEach(c => {
      const li = document.createElement("li");
      li.className = "swatch";
      li.style.background = c.hex;
      li.textContent = c.name;
      swatchList.appendChild(li);
    });
  }

  const NAME_PALETTE = ["#0077b6", "#111a33", "#7b2cbf", "#00806e"];
  const CUSTOM_PALETTE = ["#0077b6", "#111a33", "#7b2cbf", "#00806e"];
  const MAX_NUMBER_SEGMENTS = 60; // keeps slices readable and the DOM light

  function customRange(){
    const min = Math.min(Number(minInput.value), Number(maxInput.value));
    const max = Math.max(Number(minInput.value), Number(maxInput.value));
    return { min, max, size: max - min + 1 };
  }

  // Builds the custom-range wheel. Every segment always shows a real number:
  // if the range fits, one segment per integer; if it's wider than the
  // readable cap, an evenly-spaced sample across the full range instead
  // (still real numbers, just not every single one).
  function customNumberSegments(){
    const { min, max, size } = customRange();
    let values;
    if (size <= MAX_NUMBER_SEGMENTS){
      values = Array.from({ length: size }, (_, i) => min + i);
    } else {
      const set = new Set();
      for (let i = 0; i < MAX_NUMBER_SEGMENTS; i++){
        set.add(Math.round(min + (i * (max - min)) / (MAX_NUMBER_SEGMENTS - 1)));
      }
      values = Array.from(set).sort((a, b) => a - b);
    }
    const colors = assignColorsNoAdjacent(values.length, CUSTOM_PALETTE);
    return values.map((v, i) => ({ label: String(v), color: colors[i] }));
  }

  /* ---------------- wheel construction ---------------- */
  // What is still on the wheel. `id` is the position in the full list.
  function currentSegments(){
    const left = allSegments()
      .map((seg, id) => ({ ...seg, id }))
      .filter(seg => !out.has(seg.id));
    // recolor so neighbors never match after a slice is removed
    // the Colors table keeps its own colors, since they are the results
    const palette = THEMES[themeSelect.value] ||
      (out.size && currentMode === "names" ? NAME_PALETTE : null);
    if (palette && currentMode !== "colors"){
      const colors = assignColorsNoAdjacent(left.length, palette);
      left.forEach((seg, i) => { seg.color = colors[i]; });
    }
    return left;
  }

  function allSegments(){
    if (currentMode === "names"){
      const colors = assignColorsNoAdjacent(names.length, NAME_PALETTE);
      return names.map((n, i) => ({ label: n, color: colors[i] }));
    }
    if (currentMode === "colors"){
      return COLORS.map(c => ({ label: c.name, color: c.hex }));
    }
    // numbers
    if (numberSubmode === "classic"){
      return EURO_ORDER.map(n => ({ label: String(n), color: numberColor(n) }));
    }
    return customNumberSegments();
  }

  function rebuildWheel(){
    const segments = currentSegments();
    wheelInner.innerHTML = "";

    if (segments.length === 0){
      wheelInner.style.background = "var(--felt)";
      return;
    }

    const step = 360 / segments.length;
    let stops = [];
    segments.forEach((seg, i) => {
      const start = (i * step).toFixed(3);
      const end = ((i + 1) * step).toFixed(3);
      stops.push(`${seg.color} ${start}deg ${end}deg`);
    });
    wheelInner.style.background = `conic-gradient(${stops.join(",")})`;

    if (currentMode !== "colors"){
      segments.forEach((seg, i) => {
        if (!seg.label) return;
        const mid = i * step + step / 2;
        const label = document.createElement("div");
        label.className = "wheel-slice-label";
        // label div is pivoted at the wheel's exact center (see CSS transform-origin),
        // so a single rotate places it radially along its slice — no counter-rotate needed.
        label.style.transform = `rotate(${mid - 90}deg)`;
        const size = seg.label.length > 10 ? 0.58 : segments.length > 40 ? 0.56 : segments.length > 24 ? 0.62 : 0.72;
        label.style.fontSize = `${size * fontInput.value / 100}rem`;
        label.style.color = textColor(seg.color);
        label.style.textShadow = "none";
        label.dataset.size = size;
        const span = document.createElement("span");
        span.textContent = seg.label;
        label.appendChild(span);
        wheelInner.appendChild(label);
      });
    }
  }

  /* ---------------- spin availability ---------------- */
  function updateSpinAvailability(){
    let ok = true;
    if (currentMode === "names") ok = names.length >= 2;
    if (currentMode === "numbers" && numberSubmode === "custom"){
      ok = Number(minInput.value) < Number(maxInput.value);
    }
    if (lmsToggle.checked && currentMode) ok = ok && currentSegments().length >= 2;
    spinBtn.disabled = !ok || isSpinning || autoRolling;
    autoBtn.disabled = !ok && !autoRolling;
    if (!ok && autoRolling) stopAuto();
  }

  function setSpinning(value){
    isSpinning = value;
    // no changing the wheel while it is turning
    document.querySelectorAll(".controls-column .panel button, .controls-column .panel input")
      .forEach(el => { el.disabled = value; });
    lmsToggle.disabled = value;
    clearNamesBtn.disabled = value || names.length === 0;
    updateSpinAvailability();
  }

  /* ---------------- spin logic ---------------- */
  spinBtn.addEventListener("click", spin);
  autoBtn.addEventListener("click", () => autoRolling ? stopAuto() : startAuto());

  function spin(){
    if (isSpinning || !currentMode) return;
    updateSpinAvailability();
    if (spinBtn.disabled && !autoRolling) return;

    closePopup();
    if (lmsToggle.checked) rebuildWheel();
    autoStatus.textContent = autoRolling ? "Auto rolling…" : "";
    setSpinning(true);
    resultCard.hidden = true;

    const segments = currentSegments();
    const n = segments.length;
    const winnerIndex = Math.floor(Math.random() * n);
    const step = 360 / n;
    const winnerMid = winnerIndex * step + step / 2;

    const normalizedCurrent = ((currentRotation % 360) + 360) % 360;
    const fullSpins = 6 + Math.floor(Math.random() * 3); // 6-8 extra spins
    const delta = (((360 - winnerMid) - normalizedCurrent) + 360 * 100) % 360;
    currentRotation += fullSpins * 360 + delta;

    wheelInner.style.transform = `rotate(${currentRotation}deg)`;
    startDrumRoll();

    hubNumber.textContent = "…";

    const onDone = e => {
      if (e.target !== wheelInner) return;
      wheelInner.removeEventListener("transitionend", onDone);
      pendingSpin = null;
      const winner = segments[winnerIndex];
      // read the label now, so it matches the current list
      finishSpin(winner.label, winner.color, winner.id);
    };
    pendingSpin = onDone;
    wheelInner.addEventListener("transitionend", onDone);
  }

  function finishSpin(label, color, id){
    const lms = lmsToggle.checked;
    let champion = null;
    if (lms){
      out.add(id);
      const left = currentSegments();
      if (left.length === 1) champion = left[0];
    }
    setSpinning(false);
    markOut();
    stopDrumRoll();
    playCrash();

    hubNumber.textContent = label;
    if (currentMode === "names"){
      hubNumber.style.fontSize = label.length > 10 ? "0.7rem" : label.length > 6 ? "0.85rem" : "1.1rem";
    } else if (currentMode === "colors"){
      hubNumber.style.fontSize = "0.95rem";
    } else if (currentMode === "numbers"){
      hubNumber.style.fontSize = "1rem";
    }

    resultEyebrow.textContent = champion ? "Last one standing" : lms ? "Eliminated" : "Result";
    resultValue.textContent = champion ? champion.label : label;
    resultCard.hidden = false;
    resultCard.style.animation = "none";
    void resultCard.offsetHeight;
    resultCard.style.animation = "";

    addHistory(label, color);

    if (champion){
      // the final winner always pops up, even with the popup switched off
      stopAuto();
      hubNumber.textContent = champion.label;
      openPopup("Last one standing", champion.label);
      popupStatus.textContent = `${label} was the last one eliminated.`;
      newRoundBtn.hidden = false;
      burstConfetti(champion.color);
      return;
    }
    if (!lms) burstConfetti(color);
    if (popupToggle.checked) openPopup(lms ? "Eliminated" : "We have a winner", label);
    if (autoRolling) startCountdown();
  }

  /* ---------------- auto roll ---------------- */
  delayInput.addEventListener("input", () => {
    delayValue.textContent = `${delayInput.value}s`;
  });

  function startAuto(){
    autoRolling = true;
    autoBtn.textContent = "Stop auto roll";
    if (isSpinning) updateSpinAvailability();
    else spin();
  }

  function stopAuto(){
    clearInterval(autoTimer);
    autoRolling = false;
    autoBtn.textContent = "Start auto roll";
    autoStatus.textContent = "";
    popupStatus.textContent = "";
    popupStop.hidden = true;
    if (currentMode) updateSpinAvailability();
  }

  // Waits the chosen number of seconds after a result, then spins again.
  function startCountdown(){
    clearInterval(autoTimer);
    let left = Number(delayInput.value);
    const show = () => {
      const text = isEditingName ? "Paused while you edit a name" : `Next spin in ${left}s`;
      autoStatus.textContent = text;
      popupStatus.textContent = text;
    };
    show();
    autoTimer = setInterval(() => {
      if (!isEditingName) left--;
      if (left <= 0){
        clearInterval(autoTimer);
        spin();
      } else {
        show();
      }
    }, 1000);
  }

  /* ---------------- winner popup ---------------- */
  function openPopup(title, label){
    popupEyebrow.textContent = title;
    popupValue.textContent = label;
    popupStop.hidden = !autoRolling;
    popupStatus.textContent = "";
    winnerPopup.hidden = false;
    popupClose.focus();
  }

  function closePopup(){
    winnerPopup.hidden = true;
  }

  popupClose.addEventListener("click", closePopup);
  popupStop.addEventListener("click", () => { stopAuto(); closePopup(); });
  winnerPopup.addEventListener("click", e => { if (e.target === winnerPopup) closePopup(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePopup(); });
  popupToggle.addEventListener("change", () => { if (!popupToggle.checked) closePopup(); });

  /* ---------------- last man standing ---------------- */
  // Crosses out eliminated entries and updates the "left" counter.
  function markOut(){
    nameList.querySelectorAll(".chip").forEach((el, i) =>
      el.classList.toggle("is-out", currentMode === "names" && out.has(i)));
    swatchList.querySelectorAll(".swatch").forEach((el, i) =>
      el.classList.toggle("is-out", currentMode === "colors" && out.has(i)));

    const total = currentMode ? allSegments().length : 0;
    lmsStatus.textContent = lmsToggle.checked && total >= 2
      ? `${total - out.size} of ${total} still standing`
      : "";
    newRoundBtn.hidden = !(lmsToggle.checked && total >= 2 && total - out.size === 1);
  }

  function newRound(){
    if (isSpinning) return;
    stopAuto();
    out.clear();
    closePopup();
    resultCard.hidden = true;
    hubNumber.textContent = "?";
    markOut();
    rebuildWheel();
    updateSpinAvailability();
  }

  lmsToggle.addEventListener("change", newRound);
  newRoundBtn.addEventListener("click", newRound);

  /* ---------------- wheel settings ---------------- */
  themeSelect.addEventListener("change", () => { if (!isSpinning) rebuildWheel(); });
  fontInput.addEventListener("input", () => {
    fontValue.textContent = `${fontInput.value}%`;
    // resize in place so it also works while the wheel is turning
    wheelInner.querySelectorAll(".wheel-slice-label").forEach(label => {
      const base = Number(label.dataset.size);
      label.style.fontSize = `${base * fontInput.value / 100}rem`;
    });
  });

  /* ---------------- sound ---------------- */
  // Put drumroll.mp3 and crash.mp3 next to index.html to use your own sounds.
  // If a file is missing, a sound made in the browser is used instead.
  const clips = {};

  async function loadClip(name){
    try {
      const response = await fetch(`${name}.mp3`);
      if (!response.ok) return;
      const decoder = new OfflineAudioContext(1, 1, 44100);
      clips[name] = await decoder.decodeAudioData(await response.arrayBuffer());
    } catch { /* keep the built-in sound */ }
  }
  loadClip("drumroll");
  loadClip("crash");

  function playClip(name, output, loop){
    const source = audio.createBufferSource();
    source.buffer = clips[name];
    source.loop = loop;   // a short drum roll repeats until the wheel stops
    source.connect(output);
    source.start();
    return source;
  }

  let audio = null;      // created on the first spin, after a click
  let drumGain = null;
  let drumSource = null; // your drumroll.mp3 while it plays

  function noiseHit(output, time, length, volume, filterType, frequency){
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++){
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = filterType;
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(output);
    source.start(time);
  }

  function startDrumRoll(){
    stopDrumRoll();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!soundToggle.checked || !Ctx) return;
    audio = audio || new Ctx();
    audio.resume();
    drumGain = audio.createGain();
    drumGain.connect(audio.destination);
    if (clips.drumroll){
      drumSource = playClip("drumroll", drumGain, true);
      return;
    }

    const length = 4.2;  // same as the wheel's spin time in style.css
    for (let t = 0; t < length; t += 0.045){
      const volume = 0.2 + 0.6 * (t / length) + Math.random() * 0.1; // builds up
      noiseHit(drumGain, audio.currentTime + t, 0.09, volume, "lowpass", 1800);
    }
  }

  function stopDrumRoll(){
    if (drumSource) drumSource.stop();
    drumSource = null;
    if (drumGain) drumGain.disconnect();
    drumGain = null;
  }

  function playCrash(){
    if (!soundToggle.checked || !audio) return;
    if (clips.crash){
      playClip("crash", audio.destination, false);
      return;
    }
    noiseHit(audio.destination, audio.currentTime, 1.2, 0.7, "highpass", 3000);
  }

  soundToggle.addEventListener("change", () => { if (!soundToggle.checked) stopDrumRoll(); });

  /* ---------------- history ---------------- */
  function addHistory(label, color){
    if (historyList.querySelector(".history__empty")){
      historyList.innerHTML = "";
    }
    const li = document.createElement("li");
    li.className = "history__item";
    li.innerHTML = `<span class="swatch-dot" style="background:${color}"></span>${escapeHtml(label)}`;
    historyList.prepend(li);
    while (historyList.children.length > 10){
      historyList.removeChild(historyList.lastChild);
    }
  }

  /* ---------------- confetti ---------------- */
  function resizeCanvas(){
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function burstConfetti(seedColor){
    const palette = [seedColor, "#00e5ff", "#ff2bd6", "#e6f1ff"];
    const particles = Array.from({ length: 70 }, () => ({
      x: confettiCanvas.width / 2,
      y: confettiCanvas.height * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: Math.random() * -10 - 4,
      size: 4 + Math.random() * 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 0
    }));

    let frame = 0;
    const maxFrames = 90;

    function tick(){
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      particles.forEach(p => {
        p.vy += 0.35; // gravity
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        ctx.globalAlpha = Math.max(0, 1 - frame / maxFrames);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;
      frame++;
      if (frame < maxFrames){
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- utils ---------------- */
  function escapeHtml(str){
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

})();
