(function () {
  const DATA = window.CURRICULUM_DATA;
  if (!DATA) return;

  const state = {
    courseId: DATA.courses[0].id,
    level: "all",
    query: "",
    matrixMode: false,
    theme: localStorage.getItem("etc_theme") || "light"
  };

  // Read initial hash (#course=coach&level=advanced)
  function parseHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const c = params.get("course");
    const l = params.get("level");
    const m = params.get("view");
    if (c && DATA.courses.some(x => x.id === c)) state.courseId = c;
    if (l && ["all", "basic", "intermediate", "advanced"].includes(l)) state.level = l;
    if (m === "matrix") state.matrixMode = true;
  }

  function updateHash() {
    const params = new URLSearchParams();
    if (state.matrixMode) {
      params.set("view", "matrix");
    } else {
      params.set("course", state.courseId);
      if (state.level !== "all") params.set("level", state.level);
    }
    history.replaceState(null, "", "#" + params.toString());
  }

  function formatSize(mb) {
    if (mb >= 1024) return (mb / 1024).toFixed(2) + " GB";
    return mb.toFixed(1) + " MB";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const label = document.getElementById("themeLabel");
    if (label) label.textContent = state.theme === "dark" ? "โหมดสว่าง" : "โหมดมืด";
  }

  function renderHeroStats() {
    const t = DATA.project.totals;
    const stats = [
      { val: t.courses, unit: "หลักสูตร", label: "อาชีพมาตรฐานสากล (3 ระดับ/อาชีพ)" },
      { val: t.chapters, unit: "บทเรียน", label: "เนื้อหาครบระดับต้น–กลาง–สูง" },
      { val: t.clips, unit: "คลิป", label: `สื่อวิดีโอ Master Edit (${t.totalSizeGB} GB)` },
      { val: t.examQuestions, unit: "ข้อสอบ", label: `เกณฑ์ประเมินผ่านร้อยละ ${DATA.project.passThresholdPct}` },
    ];
    document.getElementById("heroStats").innerHTML = stats.map(s => `
      <div class="stat-card">
        <div class="stat-value">${s.val} <span>${s.unit}</span></div>
        <div class="stat-label">${s.label}</div>
      </div>
    `).join("");
  }

  function renderCourseTabs() {
    const container = document.getElementById("courseTabs");
    container.innerHTML = DATA.courses.map(c => {
      const active = !state.matrixMode && !state.query && state.courseId === c.id;
      return `
        <button type="button"
          class="course-tab ${active ? "active" : ""}"
          style="--tab-accent: ${c.accent}"
          role="tab"
          aria-selected="${active}"
          data-course="${c.id}">
          <div class="course-tab-code">${c.code}</div>
          <div class="course-tab-title">${escapeHtml(c.shortTh)}</div>
          <div class="course-tab-meta">${c.chapterCount} บทเรียน • ${c.clipCount} คลิป</div>
        </button>
      `;
    }).join("");

    container.querySelectorAll(".course-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        state.courseId = btn.dataset.course;
        state.matrixMode = false;
        state.query = "";
        document.getElementById("searchInput").value = "";
        document.getElementById("clearSearchBtn").hidden = true;
        updateHash();
        renderAll();
      });
    });
  }

  function renderLevelPills() {
    document.querySelectorAll("#levelPills .pill").forEach(pill => {
      pill.classList.toggle("active", pill.dataset.level === state.level);
    });
  }

  function renderChapterCard(ch, courseDriveUrl, levelKey, levelLabel, courseShort) {
    const clipsHtml = ch.clips.map(cl => `
      <div class="clip-row">
        <div class="clip-name">
          <svg class="clip-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>${escapeHtml(cl.name)}</span>
        </div>
        <span class="clip-size">${formatSize(cl.sizeMB)}</span>
      </div>
    `).join("");

    const extraTag = courseShort
      ? `<span class="level-badge level-${levelKey}" style="font-size:11px;padding:2px 8px;">${escapeHtml(courseShort)} • ${escapeHtml(levelLabel)}</span>`
      : "";

    return `
      <article class="chapter-card">
        <button type="button" class="chapter-summary" aria-expanded="false">
          <div>
            ${extraTag ? `<div style="margin-bottom:6px;">${extraTag}</div>` : ""}
            <div class="chapter-title">${escapeHtml(ch.title)}</div>
            <div class="chapter-sub">
              <span>${ch.clipCount} คลิปวิดีโอ</span>
              <span>•</span>
              <span>ขนาดรวม ${formatSize(ch.totalSizeMB)}</span>
            </div>
          </div>
          <svg class="chapter-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="clips-list">
          ${clipsHtml}
          <div class="clips-footer">
            <a class="btn btn-ghost" href="${courseDriveUrl}" target="_blank" rel="noopener noreferrer">
              เปิดโฟลเดอร์วิดีโอใน Google Drive ↗
            </a>
          </div>
        </div>
      </article>
    `;
  }

  function wireChapterToggles(root) {
    root.querySelectorAll(".chapter-summary").forEach(btn => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".chapter-card");
        const isOpen = card.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(isOpen));
      });
    });
  }

  function renderCourseView() {
    const course = DATA.courses.find(c => c.id === state.courseId) || DATA.courses[0];
    const headerEl = document.getElementById("courseHeaderCard");
    headerEl.style.setProperty("--course-accent", course.accent);

    headerEl.innerHTML = `
      <div class="course-overview-top">
        <div>
          <div style="font-family:Prompt,sans-serif;font-size:12px;font-weight:600;color:${course.accent};margin-bottom:4px;">${course.code} • ${course.titleEn}</div>
          <h2>${escapeHtml(course.titleTh)}</h2>
        </div>
        <a class="btn btn-primary" href="${course.driveUrl}" target="_blank" rel="noopener noreferrer" style="background:${course.accent};">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          <span>เปิดโฟลเดอร์วิดีโอหลักสูตรนี้ (Drive)</span>
        </a>
      </div>
      <p class="course-objective"><strong>วัตถุประสงค์การเรียนรู้:</strong> ${escapeHtml(course.objective)}</p>
      <div class="course-meta-grid">
        <div class="meta-box">
          <div class="meta-box-label">จำนวนบทเรียน & สื่อ Master Edit</div>
          <div class="meta-box-val">${course.chapterCount} บทเรียน • ${course.clipCount} คลิป (${course.totalSizeGB} GB)</div>
        </div>
        <div class="meta-box">
          <div class="meta-box-label">ข้อสอบวัดสมรรถนะ (เกณฑ์ผ่าน 80%)</div>
          <div class="meta-box-val">${course.examTotal} ข้อ (ต้น ${course.examByLevel.basic} / กลาง ${course.examByLevel.intermediate} / สูง ${course.examByLevel.advanced})</div>
        </div>
        <div class="meta-box">
          <div class="meta-box-label">ระยะเวลาการเรียนรู้</div>
          <div class="meta-box-val">${course.durationHours} ชั่วโมง (Hybrid)</div>
        </div>
        <div class="meta-box">
          <div class="meta-box-label">เป้าหมายผู้เรียนตามหลักสูตร</div>
          <div class="meta-box-val">${escapeHtml(course.capacity)}</div>
        </div>
      </div>
      <div class="course-people">
        <div><strong>คณะวิทยากรผู้สอน:</strong> ${escapeHtml(course.instructors)}</div>
        <div><strong>ที่ปรึกษาหลักสูตร:</strong> ${escapeHtml(course.advisors)}</div>
      </div>
    `;

    const visibleLevels = state.level === "all"
      ? course.levels
      : course.levels.filter(l => l.key === state.level);

    const levelsEl = document.getElementById("levelsContainer");
    levelsEl.innerHTML = visibleLevels.map(lv => `
      <section class="level-section">
        <div class="level-header">
          <div class="level-title-group">
            <span class="level-badge level-${lv.key}">${escapeHtml(lv.labelTh)}</span>
            <h3>${escapeHtml(lv.labelEn)}</h3>
          </div>
          <div class="level-stats">
            <span class="level-stat-chip">${lv.chapterCount} บทเรียน</span>
            <span class="level-stat-chip">${lv.clipCount} คลิป (${lv.totalSizeGB} GB)</span>
            <span class="level-stat-chip">ข้อสอบ ${lv.examCount} ข้อ</span>
          </div>
        </div>
        <div class="chapters-grid">
          ${lv.chapters.map(ch => renderChapterCard(ch, course.driveUrl, lv.key, lv.labelTh, null)).join("")}
        </div>
      </section>
    `).join("");

    wireChapterToggles(levelsEl);
  }

  function renderMatrixView() {
    const el = document.getElementById("matrixView");
    const rows = DATA.courses.map(c => {
      const b = c.levels.find(l => l.key === "basic");
      const m = c.levels.find(l => l.key === "intermediate");
      const a = c.levels.find(l => l.key === "advanced");
      return `
        <tr>
          <td>
            <button type="button" class="matrix-link-btn" data-jump="${c.id}">${escapeHtml(c.titleTh)}</button>
            <div style="font-size:12px;color:var(--text-muted);">${c.titleEn}</div>
          </td>
          <td><strong>${b.chapterCount}</strong> บท / ${b.clipCount} คลิป<br /><span style="font-size:12px;color:var(--text-muted);">สอบ ${b.examCount} ข้อ</span></td>
          <td><strong>${m.chapterCount}</strong> บท / ${m.clipCount} คลิป<br /><span style="font-size:12px;color:var(--text-muted);">สอบ ${m.examCount} ข้อ</span></td>
          <td><strong>${a.chapterCount}</strong> บท / ${a.clipCount} คลิป<br /><span style="font-size:12px;color:var(--text-muted);">สอบ ${a.examCount} ข้อ</span></td>
          <td><strong>${c.chapterCount} บทเรียน</strong><br /><span style="font-size:12px;color:var(--text-muted);">${c.clipCount} คลิป (${c.totalSizeGB} GB)</span></td>
          <td><a class="btn btn-ghost" href="${c.driveUrl}" target="_blank" rel="noopener noreferrer">Drive ↗</a></td>
        </tr>
      `;
    }).join("");

    const t = DATA.project.totals;
    el.innerHTML = `
      <div class="matrix-card">
        <h2>ตารางเปรียบเทียบโครงสร้างหลักสูตร 5 อาชีพ × 3 ระดับสมรรถนะ</h2>
        <p class="matrix-sub">คลิกชื่อหลักสูตรเพื่อเปิดดูรายละเอียดบทเรียนและรายชื่อคลิปวิดีโอ Master Edit ทั้งหมด</p>
        <div class="table-wrap">
          <table class="matrix-table">
            <thead>
              <tr>
                <th>หลักสูตรวิชาชีพ (5 อาชีพ)</th>
                <th>ระดับเบื้องต้น</th>
                <th>ระดับกลาง</th>
                <th>ระดับสูง</th>
                <th>รวมทั้งหลักสูตร</th>
                <th>ไฟล์วิดีโอ</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
              <tr style="background:var(--surface-alt);font-weight:700;">
                <td>รวมทั้งหมด 5 หลักสูตรวิชาชีพ</td>
                <td colspan="3">แบ่งเป็น 3 ระดับมาตรฐานทุกหลักสูตร (เกณฑ์ผ่าน 80% รวม ${t.examQuestions} ข้อสอบ)</td>
                <td>${t.chapters} บทเรียน • ${t.clips} คลิป (${t.totalSizeGB} GB)</td>
                <td><a class="btn btn-primary" href="${DATA.project.masterDriveUrl}" target="_blank" rel="noopener noreferrer">ทั้งหมด ↗</a></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelectorAll("[data-jump]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.courseId = btn.dataset.jump;
        state.matrixMode = false;
        updateHash();
        renderAll();
      });
    });
  }

  function renderSearchResults() {
    const q = state.query.trim().toLowerCase();
    const el = document.getElementById("searchResultsView");
    const matches = [];

    DATA.courses.forEach(c => {
      c.levels.forEach(lv => {
        if (state.level !== "all" && lv.key !== state.level) return;
        lv.chapters.forEach(ch => {
          const hitTitle = ch.title.toLowerCase().includes(q) || c.titleTh.toLowerCase().includes(q);
          const hitClips = ch.clips.some(cl => cl.name.toLowerCase().includes(q));
          if (hitTitle || hitClips) {
            matches.push({ ch, course: c, level: lv });
          }
        });
      });
    });

    if (matches.length === 0) {
      el.innerHTML = `<div class="empty-state">ไม่พบบทเรียนหรือคลิปวิดีโอที่ตรงกับคำค้นหา "<strong>${escapeHtml(state.query)}</strong>"</div>`;
      return;
    }

    el.innerHTML = `
      <div class="search-header">
        <h2 style="margin:0;font-size:18px;">ผลการค้นหา "${escapeHtml(state.query)}" — พบ ${matches.length} บทเรียน</h2>
      </div>
      <div class="chapters-grid">
        ${matches.map(m => renderChapterCard(m.ch, m.course.driveUrl, m.level.key, m.level.labelTh, m.course.shortTh)).join("")}
      </div>
    `;
    wireChapterToggles(el);
  }

  function renderAll() {
    renderCourseTabs();
    renderLevelPills();

    const matrixBtn = document.getElementById("viewMatrixBtn");
    matrixBtn.setAttribute("aria-pressed", String(state.matrixMode));

    const matrixView = document.getElementById("matrixView");
    const searchView = document.getElementById("searchResultsView");
    const courseView = document.getElementById("courseView");

    if (state.query.trim()) {
      matrixView.hidden = true;
      courseView.hidden = true;
      searchView.hidden = false;
      renderSearchResults();
    } else if (state.matrixMode) {
      searchView.hidden = true;
      courseView.hidden = true;
      matrixView.hidden = false;
      renderMatrixView();
    } else {
      matrixView.hidden = true;
      searchView.hidden = true;
      courseView.hidden = false;
      renderCourseView();
    }
  }

  // Wire global events
  document.getElementById("levelPills").addEventListener("click", e => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    state.level = pill.dataset.level;
    state.matrixMode = false;
    updateHash();
    renderAll();
  });

  const searchInput = document.getElementById("searchInput");
  const clearBtn = document.getElementById("clearSearchBtn");
  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    clearBtn.hidden = !state.query;
    renderAll();
  });
  clearBtn.addEventListener("click", () => {
    state.query = "";
    searchInput.value = "";
    clearBtn.hidden = true;
    renderAll();
  });

  document.getElementById("viewMatrixBtn").addEventListener("click", () => {
    state.matrixMode = !state.matrixMode;
    state.query = "";
    searchInput.value = "";
    clearBtn.hidden = true;
    updateHash();
    renderAll();
  });

  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("etc_theme", state.theme);
    applyTheme();
  });

  // Init
  parseHash();
  applyTheme();
  renderHeroStats();
  renderAll();
})();
