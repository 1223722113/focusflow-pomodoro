/* FocusFlow Pomodoro — Drift-free Timer + Web Audio Chime + localStorage Persistence */
(() => {
  const STORAGE_KEY = "focusflow_pomodoro_v1_state";
  const RING_RADIUS = 112;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  const MODE_LABELS = {
    focus: "深度专注模式",
    short: "短暂放松一下",
    long: "长休息 · 恢复精力",
  };

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function loadState() {
    const today = getTodayKey();
    const fallback = {
      durations: { focus: 25, short: 5, long: 15 },
      mode: "focus",
      soundOn: true,
      statsDate: today,
      todayCount: 0,
      todayMinutes: 0,
      cycleCount: 0,
      activeTaskId: "t1",
      tasks: [
        { id: "t1", text: "完成今天最重要的一件深度工作", done: false },
        { id: "t2", text: "整理每日学习或项目笔记", done: false },
      ],
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const merged = {
        ...fallback,
        ...parsed,
        durations: { ...fallback.durations, ...(parsed.durations || {}) },
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
      };
      if (merged.statsDate !== today) {
        merged.statsDate = today;
        merged.todayCount = 0;
        merged.todayMinutes = 0;
        merged.cycleCount = 0;
      }
      return merged;
    } catch {
      return fallback;
    }
  }

  const state = loadState();
  let totalSeconds = state.durations[state.mode] * 60;
  let remainingSeconds = totalSeconds;
  let isRunning = false;
  let endTimestamp = null;
  let tickTimer = null;
  let toastTimer = null;

  // DOM References
  const ringProgress = document.getElementById("ringProgress");
  const ringContainer = document.getElementById("ringContainer");
  const timerDisplay = document.getElementById("timerDisplay");
  const timerStatus = document.getElementById("timerStatus");
  const cycleDotsEl = document.getElementById("cycleDots");
  const toggleBtn = document.getElementById("toggleBtn");
  const resetBtn = document.getElementById("resetBtn");
  const skipBtn = document.getElementById("skipBtn");
  const todayCountEl = document.getElementById("todayCount");
  const todayMinutesEl = document.getElementById("todayMinutes");
  const soundToggleBtn = document.getElementById("soundToggleBtn");
  const soundIcon = document.getElementById("soundIcon");
  const settingsToggleBtn = document.getElementById("settingsToggleBtn");
  const settingsPanel = document.getElementById("settingsPanel");
  const cfgFocus = document.getElementById("cfgFocus");
  const cfgShort = document.getElementById("cfgShort");
  const cfgLong = document.getElementById("cfgLong");
  const saveSettingsBtn = document.getElementById("saveSettingsBtn");
  const testChimeBtn = document.getElementById("testChimeBtn");
  const modeTabs = Array.from(document.querySelectorAll(".mode-tab"));
  const activeTaskText = document.getElementById("activeTaskText");
  const taskForm = document.getElementById("taskForm");
  const taskInput = document.getElementById("taskInput");
  const taskList = document.getElementById("taskList");
  const emptyTasks = document.getElementById("emptyTasks");
  const taskCounter = document.getElementById("taskCounter");
  const clearDoneBtn = document.getElementById("clearDoneBtn");
  const storageTag = document.getElementById("storageTag");
  const toastEl = document.getElementById("toast");

  ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE.toFixed(2)}`;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageTag.textContent = "✓ 本地已保存";
    } catch {
      storageTag.textContent = "⚠ 本地存储受限";
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  // Synthesize warm harmonic completion chime with Web Audio API (zero external files)
  function playChime() {
    if (!state.soundOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + i * 0.11;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.7);
      });
    } catch {
      // Ignore Web Audio restriction errors
    }
  }

  function formatTime(sec) {
    const safe = Math.max(0, Math.ceil(sec));
    const m = String(Math.floor(safe / 60)).padStart(2, "0");
    const s = String(safe % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function renderCycleDots() {
    const filled = state.cycleCount % 4;
    cycleDotsEl.innerHTML = "";
    for (let i = 0; i < 4; i++) {
      const dot = document.createElement("span");
      dot.className = "cycle-dot" + (i < filled ? " filled" : "");
      cycleDotsEl.appendChild(dot);
    }
  }

  function renderTimer() {
    const formatted = formatTime(remainingSeconds);
    timerDisplay.textContent = formatted;
    const remainingRatio = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
    const visualRatio = Math.max(0, Math.min(1, remainingRatio));
    const offset = RING_CIRCUMFERENCE * (1 - visualRatio);
    ringProgress.style.strokeDashoffset = offset.toFixed(2);

    if (isRunning) {
      timerStatus.textContent = MODE_LABELS[state.mode] + " · 进行中";
      toggleBtn.textContent = "暂停";
      toggleBtn.classList.add("running");
      document.title = `${formatted} · ${state.mode === "focus" ? "专注中" : "休息中"} - FocusFlow`;
    } else {
      timerStatus.textContent =
        remainingSeconds < totalSeconds ? "已暂停 · 点击继续" : MODE_LABELS[state.mode];
      toggleBtn.textContent =
        remainingSeconds < totalSeconds
          ? "继续"
          : state.mode === "focus"
            ? "开始专注"
            : "开始休息";
      toggleBtn.classList.remove("running");
      document.title = "FocusFlow · 极简专注番茄钟";
    }

    document.body.classList.toggle("mode-break", state.mode !== "focus");
    todayCountEl.textContent = String(state.todayCount);
    todayMinutesEl.textContent = String(state.todayMinutes);
    soundIcon.textContent = state.soundOn ? "🔊" : "🔇";
    renderCycleDots();
  }

  function renderModeTabs() {
    modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === state.mode;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function renderActiveTask() {
    const task = state.tasks.find((t) => t.id === state.activeTaskId && !t.done);
    if (task) {
      activeTaskText.textContent = task.text;
    } else {
      const firstOpen = state.tasks.find((t) => !t.done);
      activeTaskText.textContent = firstOpen
        ? firstOpen.text
        : "所有任务已完成，或添加一个新的专注目标";
    }
  }

  function renderTasks() {
    taskList.innerHTML = "";
    const doneCount = state.tasks.filter((t) => t.done).length;
    taskCounter.textContent = `${doneCount} / ${state.tasks.length}`;
    emptyTasks.hidden = state.tasks.length > 0;

    state.tasks.forEach((task) => {
      const li = document.createElement("li");
      li.className = "task-item";
      if (task.done) li.classList.add("done");
      if (task.id === state.activeTaskId && !task.done) li.classList.add("active-focus");

      const left = document.createElement("div");
      left.className = "task-left";

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "task-check";
      checkBtn.textContent = task.done ? "✓" : "";
      checkBtn.setAttribute("aria-label", task.done ? "取消完成" : "标记完成");
      checkBtn.addEventListener("click", () => toggleTask(task.id));

      const label = document.createElement("span");
      label.className = "task-label";
      label.textContent = task.text;
      label.title = task.text;
      label.addEventListener("click", () => setActiveTask(task.id));

      left.append(checkBtn, label);

      const actions = document.createElement("div");
      actions.className = "task-actions";

      if (!task.done) {
        const pinBtn = document.createElement("button");
        pinBtn.type = "button";
        pinBtn.className = "focus-pin-btn";
        pinBtn.textContent = task.id === state.activeTaskId ? "专注中" : "设为目标";
        pinBtn.addEventListener("click", () => setActiveTask(task.id));
        actions.appendChild(pinBtn);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "del-btn";
      delBtn.textContent = "×";
      delBtn.setAttribute("aria-label", "删除任务");
      delBtn.addEventListener("click", () => deleteTask(task.id));
      actions.appendChild(delBtn);

      li.append(left, actions);
      taskList.appendChild(li);
    });

    renderActiveTask();
  }

  function stopTimer() {
    isRunning = false;
    endTimestamp = null;
    clearInterval(tickTimer);
    tickTimer = null;
  }

  function switchMode(newMode, notifyMsg) {
    stopTimer();
    state.mode = newMode;
    totalSeconds = state.durations[newMode] * 60;
    remainingSeconds = totalSeconds;
    saveState();
    renderModeTabs();
    renderTimer();
    if (notifyMsg) showToast(notifyMsg);
  }

  function handleComplete(skipped = false) {
    stopTimer();
    ringContainer.classList.remove("pulse");
    void ringContainer.offsetWidth;
    ringContainer.classList.add("pulse");

    if (!skipped) {
      playChime();
    }

    if (state.mode === "focus") {
      if (!skipped) {
        state.todayCount += 1;
        state.todayMinutes += state.durations.focus;
        state.cycleCount += 1;
        saveState();
      }
      const nextBreak = state.cycleCount > 0 && state.cycleCount % 4 === 0 ? "long" : "short";
      const msg = skipped
        ? "已跳过当前专注，进入休息阶段"
        : nextBreak === "long"
          ? "🎉 完成第 4 个番茄！奖励自己一次长休息"
          : "🍅 专注完成！休息几分钟再继续";
      switchMode(nextBreak, msg);
    } else {
      switchMode("focus", skipped ? "已跳过休息，准备开始下一轮专注" : "✨ 休息结束，开启下一轮深度专注！");
    }
  }

  function tick() {
    if (!isRunning || !endTimestamp) return;
    const msLeft = endTimestamp - Date.now();
    remainingSeconds = Math.max(0, msLeft / 1000);
    renderTimer();
    if (remainingSeconds <= 0) {
      handleComplete(false);
    }
  }

  function toggleTimer() {
    if (isRunning) {
      stopTimer();
      renderTimer();
      return;
    }
    if (remainingSeconds <= 0) {
      remainingSeconds = totalSeconds;
    }
    isRunning = true;
    endTimestamp = Date.now() + remainingSeconds * 1000;
    tickTimer = setInterval(tick, 200);
    renderTimer();
  }

  function resetTimer() {
    stopTimer();
    totalSeconds = state.durations[state.mode] * 60;
    remainingSeconds = totalSeconds;
    renderTimer();
    showToast("计时器已重置");
  }

  function addTask(text) {
    const clean = text.trim();
    if (!clean) return;
    const id = "t_" + Date.now();
    state.tasks.unshift({ id, text: clean, done: false });
    if (!state.activeTaskId || !state.tasks.some((t) => t.id === state.activeTaskId && !t.done)) {
      state.activeTaskId = id;
    }
    saveState();
    renderTasks();
  }

  function toggleTask(id) {
    const item = state.tasks.find((t) => t.id === id);
    if (!item) return;
    item.done = !item.done;
    if (item.done && state.activeTaskId === id) {
      const next = state.tasks.find((t) => !t.done);
      state.activeTaskId = next ? next.id : null;
    }
    saveState();
    renderTasks();
  }

  function setActiveTask(id) {
    const item = state.tasks.find((t) => t.id === id && !t.done);
    if (!item) return;
    state.activeTaskId = id;
    saveState();
    renderTasks();
    showToast(`当前专注目标：${item.text}`);
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.activeTaskId === id) {
      const next = state.tasks.find((t) => !t.done);
      state.activeTaskId = next ? next.id : null;
    }
    saveState();
    renderTasks();
  }

  // Event Listeners
  toggleBtn.addEventListener("click", toggleTimer);
  resetBtn.addEventListener("click", resetTimer);
  skipBtn.addEventListener("click", () => handleComplete(true));

  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      if (tab.dataset.mode !== state.mode) {
        switchMode(tab.dataset.mode);
      }
    });
  });

  soundToggleBtn.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    saveState();
    renderTimer();
    showToast(state.soundOn ? "已开启完成提示音" : "已静音提示音");
  });

  settingsToggleBtn.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    if (!settingsPanel.hidden) {
      cfgFocus.value = String(state.durations.focus);
      cfgShort.value = String(state.durations.short);
      cfgLong.value = String(state.durations.long);
    }
  });

  testChimeBtn.addEventListener("click", () => {
    const prev = state.soundOn;
    state.soundOn = true;
    playChime();
    state.soundOn = prev;
  });

  saveSettingsBtn.addEventListener("click", () => {
    const f = Math.max(1, Math.min(120, Number(cfgFocus.value) || 25));
    const s = Math.max(1, Math.min(30, Number(cfgShort.value) || 5));
    const l = Math.max(1, Math.min(60, Number(cfgLong.value) || 15));
    state.durations = { focus: f, short: s, long: l };
    settingsPanel.hidden = true;
    switchMode(state.mode, `已更新时长：专注 ${f}m / 短休 ${s}m / 长休 ${l}m`);
  });

  taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addTask(taskInput.value);
    taskInput.value = "";
  });

  clearDoneBtn.addEventListener("click", () => {
    const before = state.tasks.length;
    state.tasks = state.tasks.filter((t) => !t.done);
    if (state.tasks.length < before) {
      saveState();
      renderTasks();
      showToast("已清理完成的任务");
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.code === "Space") {
      e.preventDefault();
      toggleTimer();
    } else if (e.key === "r" || e.key === "R") {
      resetTimer();
    } else if (e.key === "1") {
      switchMode("focus");
    } else if (e.key === "2") {
      switchMode("short");
    } else if (e.key === "3") {
      switchMode("long");
    }
  });

  // Initial Paint
  renderModeTabs();
  renderTasks();
  renderTimer();
})();
