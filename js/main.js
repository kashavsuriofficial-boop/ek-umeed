/**
 * Ek Umeed — Real-Time Interactive Controller
 * Connects UI components across Home, Causes, Awareness, Get Involved, and Transparency
 * directly to the SQLite backend via EkUmeedStore.
 */

(function () {
  'use strict';

  const Store = window.EkUmeedStore;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pct(current, goal) {
    if (!goal) return 0;
    return Math.min(100, Math.round((current / goal) * 100));
  }

  function categoryIconSvg(category) {
    if (category === 'Education') {
      return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    }
    if (category === 'Health Support') {
      return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>';
    }
    if (category === 'Food Assistance') {
      return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>';
    }
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22V12M12 12C12 7 7 4 3 4c0 5 3 8 9 8zM12 12c0-5 5-8 9-8 0 5-3 8-9 8z"/></svg>';
  }

  /* ------------------------------------------------------------------------
     0. 1-Second Silent Cinematic K Groups + 3D Eagle Intro (Once Per Session)
     ------------------------------------------------------------------------ */
  const kSplash = document.getElementById('k-groups-splash');
  if (kSplash && !kSplash.hidden) {
    let alreadyPlayed = false;
    try {
      alreadyPlayed = window.sessionStorage.getItem('ek_umeed_intro_played') === '1';
      if (!alreadyPlayed) {
        window.sessionStorage.setItem('ek_umeed_intro_played', '1');
      }
    } catch (e) {}

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (alreadyPlayed || reducedMotion) {
      kSplash.hidden = true;
    } else {
      const canvas = document.getElementById('k-eagle-canvas');
      const ctx = canvas ? canvas.getContext('2d') : null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      function resizeCanvas() {
        if (!canvas) return { w: window.innerWidth, h: window.innerHeight };
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w, h };
      }

      let dims = resizeCanvas();
      window.addEventListener('resize', () => {
        dims = resizeCanvas();
      });

      const particles = [];
      let startTime = null;
      const TOTAL_MS = 1000;
      let revealed = false;
      let leaving = false;

      // Hard failsafe so page can never remain blocked on any browser
      setTimeout(() => {
        kSplash.classList.add('is-revealed', 'is-leaving');
        kSplash.hidden = true;
      }, 1350);

      // 3D rotation helpers for realistic foreshortened perspective eagle mesh
      function project3D(px, py, pz, cx, cy, scale) {
        const fov = 540;
        const dist = Math.max(0.45, Number.isFinite(pz) ? pz : 1);
        const factor = (fov * scale) / (fov * 0.35 + dist * 165);
        return {
          x: cx + px * factor,
          y: cy + py * factor,
          f: factor
        };
      }

      function rotate3D(vx, vy, vz, pitch, yaw, roll) {
        // Yaw (Y)
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        const x1 = vx * cy + vz * sy;
        const z1 = -vx * sy + vz * cy;
        // Pitch (X)
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const y2 = vy * cp - z1 * sp;
        const z2 = vy * sp + z1 * cp;
        // Roll (Z)
        const cr = Math.cos(roll);
        const sr = Math.sin(roll);
        return {
          x: x1 * cr - y2 * sr,
          y: x1 * sr + y2 * cr,
          z: z2
        };
      }

      function drawGoldenEagle(progress) {
        const p = Math.max(0, Math.min(1, progress));
        if (!ctx) return { tipX: dims.w * 0.5, tipY: dims.h * 0.5, trailScale: 1 };
        const w = dims.w || 1280;
        const h = dims.h || 720;

        // Smooth ease-in-out flight from bottom-left outside corner to top-right outside corner
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const flightAngle = Math.atan2(-(h * 1.24), w * 1.26); // diagonal across actual screen corners
        const ex = -w * 0.1 + w * 1.24 * ease;
        const ey = h * 1.1 - h * 1.22 * ease - Math.sin(p * Math.PI) * Math.min(h * 0.08, 52);

        // Perspective depth: distant at entry (z=2.5), swoops closer across center (z=0.68), glides away (z=2.2)
        const prox = Math.max(0, Math.sin(p * Math.PI));
        const ez = 2.5 - 1.82 * Math.pow(prox, 0.85);
        const baseScale = Math.min(w, h) < 560 ? 1.28 : 1.58;

        // One powerful cinematic wingbeat peaked through the center crossing
        const flapPhase = p * Math.PI * 2.15 - 0.35;
        const wingSweep = Math.sin(flapPhase) * 0.95; // downstroke sweeps powerfully
        const wristBend = Math.cos(flapPhase) * 0.42;

        const pitch = -0.35 + Math.cos(flapPhase) * 0.14;
        const yaw = flightAngle + 0.32;
        const roll = -0.32 + Math.sin(flapPhase) * 0.18;

        function toScreen(lx, ly, lz) {
          const r = rotate3D(lx, ly, lz, pitch, yaw, roll);
          return project3D(r.x, r.y, ez + r.z * 0.015, ex, ey, baseScale);
        }

        // Body points in local eagle coordinates (head +X, tail -X, wingspan along Z/Y)
        const nose = toScreen(56, -4, 0);
        const chest = toScreen(20, 8, 0);
        const belly = toScreen(-20, 4, 0);
        const tailRoot = toScreen(-44, 0, 0);
        const tailL = toScreen(-86, -12, -26);
        const tailMid = toScreen(-92, -6, 0);
        const tailR = toScreen(-86, -12, 26);

        // Wing kinematics (left & right articulated 3-joint wings + primary feathers)
        function wingSide(sign) {
          const shoulder = toScreen(14, -4, sign * 12);
          const elbow = toScreen(22, -46 * wingSweep - 10, sign * 64);
          const wrist = toScreen(10, -82 * wingSweep - wristBend * 24, sign * 122);
          const tip = toScreen(-24, -108 * wingSweep - wristBend * 40, sign * 176);
          const trailingOuter = toScreen(-52, -74 * wingSweep, sign * 136);
          const trailingInner = toScreen(-36, -34 * wingSweep, sign * 68);
          const trailingRoot = toScreen(-28, 2, sign * 14);
          const primaries = [
            toScreen(-12, -104 * wingSweep - wristBend * 42, sign * 184),
            toScreen(-26, -98 * wingSweep - wristBend * 36, sign * 172),
            toScreen(-40, -88 * wingSweep - wristBend * 26, sign * 156)
          ];
          return { shoulder, elbow, wrist, tip, trailingOuter, trailingInner, trailingRoot, primaries };
        }

        const backWing = wingSide(-1);
        const frontWing = wingSide(1);

        // Draw Tail Fan
        ctx.save();
        const tailGrad = ctx.createLinearGradient(tailRoot.x, tailRoot.y, tailMid.x, tailMid.y);
        tailGrad.addColorStop(0, '#3D2B1D');
        tailGrad.addColorStop(0.7, '#825E36');
        tailGrad.addColorStop(1, '#F3B939');
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(tailRoot.x, tailRoot.y);
        ctx.lineTo(tailL.x, tailL.y);
        ctx.lineTo(tailMid.x, tailMid.y);
        ctx.lineTo(tailR.x, tailR.y);
        ctx.closePath();
        ctx.fill();

        // Draw far wing first (darker bronze shadow)
        function paintWing(wg, isFront) {
          const wgGrad = ctx.createLinearGradient(wg.shoulder.x, wg.shoulder.y, wg.tip.x, wg.tip.y);
          wgGrad.addColorStop(0, isFront ? '#402B19' : '#261A10');
          wgGrad.addColorStop(0.55, isFront ? '#8A6034' : '#573C23');
          wgGrad.addColorStop(0.88, isFront ? '#D49E42' : '#966D2D');
          wgGrad.addColorStop(1, isFront ? '#FFE8A3' : '#DFB459');

          ctx.fillStyle = wgGrad;
          ctx.beginPath();
          ctx.moveTo(wg.shoulder.x, wg.shoulder.y);
          ctx.quadraticCurveTo(wg.elbow.x, wg.elbow.y, wg.wrist.x, wg.wrist.y);
          ctx.lineTo(wg.tip.x, wg.tip.y);
          ctx.lineTo(wg.primaries[0].x, wg.primaries[0].y);
          ctx.lineTo(wg.primaries[1].x, wg.primaries[1].y);
          ctx.lineTo(wg.primaries[2].x, wg.primaries[2].y);
          ctx.lineTo(wg.trailingOuter.x, wg.trailingOuter.y);
          ctx.quadraticCurveTo(wg.trailingInner.x, wg.trailingInner.y, wg.trailingRoot.x, wg.trailingRoot.y);
          ctx.closePath();
          ctx.fill();

          if (isFront) {
            ctx.strokeStyle = 'rgba(255, 224, 138, 0.85)';
            ctx.lineWidth = Math.max(1.5, 2.4 * frontWing.shoulder.f);
            ctx.beginPath();
            ctx.moveTo(wg.shoulder.x, wg.shoulder.y);
            ctx.quadraticCurveTo(wg.elbow.x, wg.elbow.y, wg.tip.x, wg.tip.y);
            ctx.stroke();
          }
        }

        paintWing(backWing, false);

        // Eagle Torso & Golden-Brown Head silhouette
        const bodyGrad = ctx.createLinearGradient(nose.x, nose.y, tailRoot.x, tailRoot.y);
        bodyGrad.addColorStop(0, '#FFF1C4');
        bodyGrad.addColorStop(0.28, '#8B6239');
        bodyGrad.addColorStop(1, '#3A281A');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(nose.x, nose.y);
        ctx.quadraticCurveTo(chest.x, chest.y + 8 * chest.f, belly.x, belly.y + 6 * belly.f);
        ctx.lineTo(tailRoot.x, tailRoot.y);
        ctx.quadraticCurveTo(belly.x, belly.y - 11 * belly.f, chest.x, chest.y - 12 * chest.f);
        ctx.closePath();
        ctx.fill();

        // Sharp golden beak tip
        const beakTip = toScreen(65, 3, 0);
        ctx.fillStyle = '#F3B939';
        ctx.beginPath();
        ctx.moveTo(nose.x, nose.y - 3 * nose.f);
        ctx.lineTo(beakTip.x, beakTip.y);
        ctx.lineTo(nose.x - 4 * nose.f, nose.y + 4 * nose.f);
        ctx.closePath();
        ctx.fill();

        paintWing(frontWing, true);

        // Warm gold light aura following foreground wingtip
        const glowRadius = Math.max(12, 68 * frontWing.tip.f);
        const tipGlow = ctx.createRadialGradient(
          frontWing.tip.x,
          frontWing.tip.y,
          1,
          frontWing.tip.x,
          frontWing.tip.y,
          glowRadius
        );
        tipGlow.addColorStop(0, 'rgba(255, 236, 179, 0.92)');
        tipGlow.addColorStop(0.38, 'rgba(243, 185, 57, 0.5)');
        tipGlow.addColorStop(1, 'rgba(243, 185, 57, 0)');
        ctx.fillStyle = tipGlow;
        ctx.beginPath();
        ctx.arc(frontWing.tip.x, frontWing.tip.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        return { tipX: frontWing.tip.x, tipY: frontWing.tip.y, trailScale: frontWing.tip.f };
      }

      function tickIntro(now) {
        if (startTime === null) startTime = now;
        const elapsed = Math.max(0, now - startTime);
        const p = Math.max(0, Math.min(1, elapsed / TOTAL_MS));

        if (ctx) {
          try {
            ctx.clearRect(0, 0, dims.w, dims.h);

            // Spawn warm gold wingtip ribbon embers while eagle crosses screen
            const pos = drawGoldenEagle(p);
            if (p < 0.88) {
              for (let i = 0; i < 4; i++) {
                particles.push({
                  x: pos.tipX + (Math.random() - 0.5) * 10,
                  y: pos.tipY + (Math.random() - 0.5) * 10,
                  vx: -0.9 - Math.random() * 1.4,
                  vy: 0.4 + Math.random() * 1.1,
                  life: 1,
                  size: (2.0 + Math.random() * 3.0) * Math.max(0.75, pos.trailScale)
                });
              }
            }

            for (let i = particles.length - 1; i >= 0; i--) {
              const pt = particles[i];
              pt.x += pt.vx;
              pt.y += pt.vy;
              pt.life -= 0.042;
              if (pt.life <= 0) {
                particles.splice(i, 1);
                continue;
              }
              ctx.fillStyle = `rgba(243, 185, 57, ${pt.life * 0.78})`;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
              ctx.fill();
            }
          } catch (err) {
            // Do not block reveal/exit if canvas drawing fails
          }
        }

        // Reveal "K Groups" & center logo cleanly by 0.55s as gold wingtip crosses center
        if (!revealed && elapsed >= 220) {
          revealed = true;
          kSplash.classList.add('is-revealed');
        }

        // Keep readable through 0.78s, then fade smoothly into homepage by 1.00s
        if (!leaving && elapsed >= 780) {
          leaving = true;
          kSplash.classList.add('is-leaving');
        }

        if (elapsed < TOTAL_MS) {
          window.requestAnimationFrame(tickIntro);
        } else {
          kSplash.hidden = true;
        }
      }

      window.requestAnimationFrame(tickIntro);
    }
  }

  /* ------------------------------------------------------------------------
     1. Toast Notification
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     2. Mobile Navigation Toggle
     ------------------------------------------------------------------------ */
  const navToggle = document.querySelector('.nav-toggle');
  const primaryNav = document.getElementById('primary-nav');

  if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = primaryNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && primaryNav.classList.contains('is-open')) {
        primaryNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Home Page Renderer
     ------------------------------------------------------------------------ */
  function renderHome() {
    const kpiItems = document.getElementById('home-kpi-items');
    const featuredGrid = document.getElementById('home-featured-causes');
    if (!Store || (!kpiItems && !featuredGrid)) return;

    const state = Store.getState();
    const summary = state.summary;

    if (kpiItems) {
      kpiItems.textContent = summary.totalItems.toLocaleString();
      const kpiHours = document.getElementById('home-kpi-hours');
      const kpiSupporters = document.getElementById('home-kpi-supporters');
      const kpiVolunteers = document.getElementById('home-kpi-volunteers');
      if (kpiHours) kpiHours.textContent = `${summary.volunteerHours} hrs`;
      if (kpiSupporters) kpiSupporters.textContent = summary.totalSupporters.toLocaleString();
      if (kpiVolunteers) kpiVolunteers.textContent = summary.volunteerCount.toLocaleString();
    }

    if (featuredGrid && state.causes.length) {
      const picks = [state.causes[0], state.causes[2], state.causes[4]].filter(Boolean);
      featuredGrid.innerHTML = picks
        .map((c) => {
          const percent = pct(c.current, c.goal);
          const iconGold = c.category === 'Health Support' || c.category === 'Food Assistance' ? ' gold' : '';
          return `
            <article class="card">
              <div class="card-top">
                <span class="category-tag">${escapeHtml(c.category)}</span>
                <span class="badge-gold">${c.supporters} supporters</span>
              </div>
              <div class="card-icon${iconGold}" aria-hidden="true">${categoryIconSvg(c.category)}</div>
              <h3>${escapeHtml(c.title)}</h3>
              <p>${escapeHtml(c.summary)}</p>
              <div class="cause-meta">
                <span>${c.current} / ${c.goal} ${escapeHtml(c.unit)} (${percent}%)</span>
              </div>
              <div class="progress-track" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(c.title)} progress ${percent} percent">
                <div class="progress-fill" style="width:${percent}%;"></div>
              </div>
              <div class="card-footer">
                <a class="btn btn-primary btn-sm" href="causes.html">Support Cause</a>
                <span style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(c.cadence)}</span>
              </div>
            </article>
          `;
        })
        .join('');
    }
  }

  /* ------------------------------------------------------------------------
     4. Causes Page: Dynamic Cards, Pledge Modal & Launch New Cause Modal
     ------------------------------------------------------------------------ */
  const causesGrid = document.getElementById('causes-grid');
  const causeModal = document.getElementById('cause-modal');
  let renderCausesFn = null;

  if (causesGrid && Store) {
    let activeCategory = 'all';
    let searchQuery = '';
    let sortMode = 'default';
    let activeCauseId = null;
    let selectedQty = 1;
    let lastFocused = null;

    const causeFilterBtns = document.querySelectorAll('.js-cause-filter');
    const causeSearchInput = document.getElementById('cause-search');
    const causeSortSelect = document.getElementById('cause-sort');
    const causesStatus = document.getElementById('causes-status');

    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalCategory = document.getElementById('modal-category');
    const modalCadence = document.getElementById('modal-cadence');
    const modalTitle = document.getElementById('modal-title');
    const modalSummary = document.getElementById('modal-summary');
    const modalExtra = document.getElementById('modal-extra');
    const modalProgressText = document.getElementById('modal-progress-text');
    const modalSupportersText = document.getElementById('modal-supporters-text');
    const modalProgressFill = document.getElementById('modal-progress-fill');

    const pledgeForm = document.getElementById('pledge-form');
    const pledgeType = document.getElementById('pledge-type');
    const pledgeName = document.getElementById('pledge-name');
    const pledgeCity = document.getElementById('pledge-city');
    const pledgeError = document.getElementById('pledge-error');
    const pledgeSuccess = document.getElementById('pledge-success');
    const pledgeSuccessMsg = document.getElementById('pledge-success-msg');
    const pledgeAnotherBtn = document.getElementById('pledge-another-btn');
    const qtyBtns = document.querySelectorAll('.js-qty-btn');

    // New Cause Modal Elements
    const openNewCauseBtn = document.getElementById('open-new-cause-btn');
    const newCauseModal = document.getElementById('new-cause-modal');
    const newCauseCloseBtn = document.getElementById('new-cause-close-btn');
    const newCauseForm = document.getElementById('new-cause-form');
    const ncError = document.getElementById('nc-error');

    function renderCauses() {
      const state = Store.getState();
      let list = state.causes.slice();

      if (activeCategory !== 'all') {
        list = list.filter((c) => c.category === activeCategory);
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        list = list.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q) ||
            c.location.toLowerCase().includes(q)
        );
      }

      if (sortMode === 'highest') {
        list.sort((a, b) => b.current / b.goal - a.current / a.goal);
      } else if (sortMode === 'urgent') {
        list.sort((a, b) => a.current / a.goal - b.current / b.goal);
      }

      if (!list.length) {
        causesGrid.innerHTML =
          '<div class="card" style="grid-column:1/-1; text-align:center; padding:2.5rem;"><h3>No causes match your filter</h3><p>Try selecting "All Causes" or clearing your search term.</p></div>';
      } else {
        causesGrid.innerHTML = list
          .map((c) => {
            const percent = pct(c.current, c.goal);
            const iconGold = c.category === 'Health Support' || c.category === 'Food Assistance' ? ' gold' : '';
            return `
              <article class="card">
                <div class="card-top">
                  <span class="category-tag">${escapeHtml(c.category)}</span>
                  <span class="badge-gold">${c.supporters} supporters</span>
                </div>
                <div class="card-icon${iconGold}" aria-hidden="true">${categoryIconSvg(c.category)}</div>
                <h3>${escapeHtml(c.title)}</h3>
                <p>${escapeHtml(c.summary)}</p>
                <div class="cause-stats-row">
                  <span><strong>Where:</strong> ${escapeHtml(c.location)}</span>
                  <span>&bull;</span>
                  <span>${escapeHtml(c.cadence)}</span>
                </div>
                <div class="cause-meta">
                  <span>${c.current} / ${c.goal} ${escapeHtml(c.unit)} (${percent}%)</span>
                  <span class="cause-goal">Goal: ${c.goal} ${escapeHtml(c.unit)}</span>
                </div>
                <div class="progress-track" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(c.title)} progress ${percent} percent">
                  <div class="progress-fill" style="width:${percent}%;"></div>
                </div>
                <div class="card-footer">
                  <button type="button" class="btn btn-primary btn-sm js-open-cause" data-id="${escapeHtml(c.id)}" data-focus="pledge">Support Cause</button>
                  <button type="button" class="btn btn-outline btn-sm js-open-cause" data-id="${escapeHtml(c.id)}" data-focus="details">Learn More</button>
                </div>
              </article>
            `;
          })
          .join('');
      }

      if (causesStatus) {
        causesStatus.textContent = `Showing ${list.length} community causes.`;
      }
    }

    renderCausesFn = renderCauses;

    function updateModalCauseInfo(cause) {
      const percent = pct(cause.current, cause.goal);
      modalCategory.textContent = cause.category;
      modalCadence.textContent = cause.cadence;
      modalTitle.textContent = cause.title;
      modalSummary.textContent = `${cause.summary} ${cause.details}`;
      modalExtra.innerHTML = `<strong>How You Can Help:</strong> ${escapeHtml(cause.actionTip)}`;
      modalProgressText.textContent = `${cause.current} / ${cause.goal} ${cause.unit} (${percent}%)`;
      modalSupportersText.textContent = `${cause.supporters} supporters`;
      modalProgressFill.style.width = `${percent}%`;
    }

    function openCauseModal(causeId, focusMode) {
      const state = Store.getState();
      const cause = state.causes.find((c) => c.id === causeId);
      if (!cause || !causeModal) return;

      activeCauseId = causeId;
      lastFocused = document.activeElement;
      updateModalCauseInfo(cause);

      pledgeError.textContent = '';
      pledgeSuccess.hidden = true;
      pledgeForm.hidden = false;

      causeModal.hidden = false;
      causeModal.classList.add('is-open');

      if (focusMode === 'pledge') {
        pledgeName.focus();
      } else {
        modalCloseBtn.focus();
      }
    }

    function closeCauseModal() {
      if (!causeModal) return;
      causeModal.classList.remove('is-open');
      causeModal.hidden = true;
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    function openNewCauseModal() {
      if (!newCauseModal) return;
      lastFocused = document.activeElement;
      if (ncError) ncError.textContent = '';
      newCauseModal.hidden = false;
      newCauseModal.classList.add('is-open');
      const titleInput = document.getElementById('nc-title');
      if (titleInput) titleInput.focus();
    }

    function closeNewCauseModal() {
      if (!newCauseModal) return;
      newCauseModal.classList.remove('is-open');
      newCauseModal.hidden = true;
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    causesGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.js-open-cause');
      if (!btn) return;
      openCauseModal(btn.getAttribute('data-id'), btn.getAttribute('data-focus'));
    });

    causeFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-category');
        causeFilterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        renderCauses();
      });
    });

    if (causeSearchInput) {
      causeSearchInput.addEventListener('input', () => {
        searchQuery = causeSearchInput.value;
        renderCauses();
      });
    }

    if (causeSortSelect) {
      causeSortSelect.addEventListener('change', () => {
        sortMode = causeSortSelect.value;
        renderCauses();
      });
    }

    qtyBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedQty = Number(btn.getAttribute('data-qty')) || 1;
        qtyBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    if (pledgeForm) {
      pledgeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        pledgeError.textContent = '';

        const nameVal = pledgeName.value.trim();
        const cityVal = pledgeCity.value.trim();

        if (nameVal.length < 2) {
          pledgeError.textContent = 'Please enter your name (at least 2 characters).';
          pledgeName.focus();
          return;
        }
        if (cityVal.length < 2) {
          pledgeError.textContent = 'Please enter your city or neighborhood.';
          pledgeCity.focus();
          return;
        }

        const submitBtn = pledgeForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
          const newState = await Store.addPledge({
            causeId: activeCauseId,
            quantity: selectedQty,
            name: nameVal,
            city: cityVal,
            pledgeType: pledgeType.value
          });
          const updatedCause = newState.causes.find((c) => c.id === activeCauseId);
          if (updatedCause) updateModalCauseInfo(updatedCause);
          renderCauses();
          pledgeSuccessMsg.innerHTML =
            `Thank you, <strong>${escapeHtml(nameVal)}</strong> (${escapeHtml(cityVal)})! Your pledge of ` +
            `<strong>${selectedQty} ${escapeHtml(updatedCause ? updatedCause.unit : 'units')}</strong> via <strong>${escapeHtml(pledgeType.value)}</strong> ` +
            `has been saved live.`;
          pledgeForm.hidden = true;
          pledgeSuccess.hidden = false;
          showToast('Pledge saved to live database!');
        } catch (err) {
          pledgeError.textContent = err.message || 'Could not save pledge right now.';
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    if (pledgeAnotherBtn) {
      pledgeAnotherBtn.addEventListener('click', () => {
        pledgeSuccess.hidden = true;
        pledgeForm.hidden = false;
        pledgeName.focus();
      });
    }

    if (openNewCauseBtn) openNewCauseBtn.addEventListener('click', openNewCauseModal);
    if (newCauseCloseBtn) newCauseCloseBtn.addEventListener('click', closeNewCauseModal);
    if (newCauseModal) {
      newCauseModal.addEventListener('click', (e) => {
        if (e.target === newCauseModal) closeNewCauseModal();
      });
    }

    if (newCauseForm) {
      newCauseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (ncError) ncError.textContent = '';

        const category = document.getElementById('nc-category').value;
        const goal = Number(document.getElementById('nc-goal').value);
        const title = document.getElementById('nc-title').value.trim();
        const unit = document.getElementById('nc-unit').value.trim();
        const location = document.getElementById('nc-location').value.trim();
        const cadence = document.getElementById('nc-cadence').value.trim();
        const summary = document.getElementById('nc-summary').value.trim();
        const adminPin = document.getElementById('nc-admin-pin')?.value.trim() || '';

        if (title.length < 4 || summary.length < 10 || !unit || !location || goal < 5) {
          if (ncError) ncError.textContent = 'Please complete all required fields (goal at least 5).';
          return;
        }
        if (!adminPin) {
          if (ncError) ncError.textContent = 'Coordinator PIN is required.';
          return;
        }

        const submitBtn = newCauseForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
          await Store.addCause({ category, goal, title, unit, location, cadence, summary, adminPin });
          newCauseForm.reset();
          closeNewCauseModal();
          renderCauses();
          showToast('New community cause published live!');
        } catch (err) {
          if (ncError) ncError.textContent = err.message || 'Unable to create cause.';
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeCauseModal);
    if (causeModal) {
      causeModal.addEventListener('click', (e) => {
        if (e.target === causeModal) closeCauseModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (causeModal && causeModal.classList.contains('is-open')) closeCauseModal();
        if (newCauseModal && newCauseModal.classList.contains('is-open')) closeNewCauseModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Awareness Page: Filter, Search, Bookmarks, Actions & Sharing
     ------------------------------------------------------------------------ */
  const awarenessGrid = document.getElementById('awareness-grid');
  let syncAwarenessFn = null;

  if (awarenessGrid && Store) {
    const filterBtns = document.querySelectorAll('.js-filter-btn');
    const storyCards = document.querySelectorAll('.js-story-card');
    const searchInput = document.getElementById('awareness-search');
    const filterStatus = document.getElementById('filter-status');
    const savedCountEl = document.getElementById('saved-count');
    const emptyEl = document.getElementById('awareness-empty');
    const clearBtn = document.getElementById('awareness-clear-btn');

    let currentFilter = 'all';
    let currentSearch = '';

    function syncStoryButtons() {
      const state = Store.getState();
      if (savedCountEl) savedCountEl.textContent = String(state.savedStories.length);

      document.querySelectorAll('.js-save-story').forEach((btn) => {
        const id = btn.getAttribute('data-story-id');
        const isSaved = state.savedStories.includes(id);
        btn.classList.toggle('is-saved', isSaved);
        btn.textContent = isSaved ? 'Saved Tip ★' : 'Save Tip';
      });

      document.querySelectorAll('.js-act-story').forEach((btn) => {
        const id = btn.getAttribute('data-story-id');
        const hasActed = state.actedStories.includes(id);
        const count = (state.storyActions && state.storyActions[id]) || 0;
        btn.classList.toggle('is-active', hasActed);
        const countSpan = btn.querySelector('.js-act-count');
        if (countSpan) countSpan.textContent = String(count);
      });
    }

    syncAwarenessFn = syncStoryButtons;

    function applyAwarenessFilters() {
      const state = Store.getState();
      const q = currentSearch.trim().toLowerCase();
      let visible = 0;

      storyCards.forEach((card) => {
        const id = card.getAttribute('data-story-id');
        const cat = card.getAttribute('data-category');
        const text = card.textContent.toLowerCase();

        const catMatch =
          currentFilter === 'all' ||
          (currentFilter === 'saved' ? state.savedStories.includes(id) : cat === currentFilter);
        const searchMatch = !q || text.includes(q);
        const show = catMatch && searchMatch;

        card.hidden = !show;
        if (show) visible += 1;
      });

      if (emptyEl) emptyEl.hidden = visible > 0;
      if (filterStatus) filterStatus.textContent = `Showing ${visible} awareness stories.`;
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.getAttribute('data-filter');
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyAwarenessFilters();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        currentSearch = searchInput.value;
        applyAwarenessFilters();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        currentFilter = 'all';
        currentSearch = '';
        if (searchInput) searchInput.value = '';
        filterBtns.forEach((b) =>
          b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === 'all'))
        );
        applyAwarenessFilters();
      });
    }

    awarenessGrid.addEventListener('click', async (e) => {
      const saveBtn = e.target.closest('.js-save-story');
      if (saveBtn) {
        const isSaved = Store.toggleSavedStory(saveBtn.getAttribute('data-story-id'));
        syncStoryButtons();
        applyAwarenessFilters();
        showToast(isSaved ? 'Saved to your reading list!' : 'Removed from saved tips.');
        return;
      }

      const actBtn = e.target.closest('.js-act-story');
      if (actBtn) {
        const id = actBtn.getAttribute('data-story-id');
        const card = actBtn.closest('.js-story-card');
        const titleEl = card ? card.querySelector('h3') : null;
        const storyTitle = titleEl ? titleEl.textContent.trim() : 'Awareness Action';

        actBtn.disabled = true;
        try {
          const res = await Store.recordStoryAction(id, storyTitle);
          syncStoryButtons();
          showToast(
            res.incremented
              ? 'Recorded live! Thank you for taking action.'
              : 'You already recorded this action!'
          );
        } catch (err) {
          showToast('Unable to save action right now.');
        } finally {
          actBtn.disabled = false;
        }
      }
    });

    document.querySelectorAll('.share-row').forEach((row) => {
      const shareTitle = row.getAttribute('data-share-title') || 'Ek Umeed';
      const shareText = row.getAttribute('data-share-text') || 'Small Contributions, Bigger Smiles.';
      const pageUrl = window.location.href.startsWith('http')
        ? window.location.href
        : 'http://127.0.0.1:5500/awareness.html';
      const combinedMessage = `${shareTitle}: ${shareText}`;

      const waBtn = row.querySelector('.js-share-wa');
      const xBtn = row.querySelector('.js-share-x');
      const fbBtn = row.querySelector('.js-share-fb');
      const liBtn = row.querySelector('.js-share-li');
      const copyBtn = row.querySelector('.js-share-copy');

      if (waBtn) waBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(combinedMessage + ' ' + pageUrl)}`;
      if (xBtn) xBtn.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(combinedMessage)}&url=${encodeURIComponent(pageUrl)}`;
      if (fbBtn) fbBtn.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}&quote=${encodeURIComponent(combinedMessage)}`;
      if (liBtn) liBtn.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`;

      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard
              .writeText(combinedMessage)
              .then(() => showToast('Awareness tip copied to clipboard!'))
              .catch(() => showToast('Tip ready to share: ' + shareTitle));
          } else {
            showToast('Tip ready to share: ' + shareTitle);
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Get Involved Page: Role Sync, Registration & Anonymous Live Counter
     ------------------------------------------------------------------------ */
  const volunteerForm = document.getElementById('volunteer-form');
  let renderVolunteerFeedFn = null;

  if (volunteerForm && Store) {
    const helpChoices = document.querySelectorAll('.js-help-choice');
    const helpSelect = document.getElementById('vol-help');
    const volunteerSuccess = document.getElementById('volunteer-success');
    const volunteerSuccessMsg = document.getElementById('volunteer-success-msg');
    const volunteerWaBtn = document.getElementById('volunteer-wa-group-btn');
    const volunteerResetBtn = document.getElementById('volunteer-reset-btn');
    const volunteerTotalBadge = document.getElementById('volunteer-total-badge');
    const volunteerLiveCount = document.getElementById('volunteer-live-count');
    const volunteerLiveHours = document.getElementById('volunteer-live-hours');

    const nameInput = document.getElementById('vol-name');
    const phoneInput = document.getElementById('vol-phone');
    const emailInput = document.getElementById('vol-email');
    const cityInput = document.getElementById('vol-city');
    const noteInput = document.getElementById('vol-note');

    const errName = document.getElementById('err-name');
    const errPhone = document.getElementById('err-phone');
    const errEmail = document.getElementById('err-email');
    const errCity = document.getElementById('err-city');

    function syncHelpSelection(value) {
      helpChoices.forEach((card) => {
        const match = card.getAttribute('data-help') === value;
        card.classList.toggle('is-selected', match);
        card.setAttribute('aria-checked', String(match));
      });
    }

    function renderVolunteerFeed() {
      const state = Store.getState();
      const summary = state.summary || {};
      const count = Number(summary.volunteerCount || 0);
      const hours = Number(summary.volunteerHours || 0);
      if (volunteerTotalBadge) {
        volunteerTotalBadge.textContent = `${count} Volunteer${count === 1 ? '' : 's'}`;
      }
      if (volunteerLiveCount) {
        volunteerLiveCount.textContent = count.toLocaleString();
      }
      if (volunteerLiveHours) {
        volunteerLiveHours.textContent = hours.toLocaleString();
      }
    }

    renderVolunteerFeedFn = renderVolunteerFeed;

    helpChoices.forEach((card) => {
      card.addEventListener('click', () => {
        const value = card.getAttribute('data-help');
        helpSelect.value = value;
        syncHelpSelection(value);
      });
    });

    helpSelect.addEventListener('change', () => syncHelpSelection(helpSelect.value));

    function clearErrors() {
      [errName, errPhone, errEmail, errCity].forEach((el) => {
        if (el) el.textContent = '';
      });
      [nameInput, phoneInput, emailInput, cityInput].forEach((input) => {
        if (input) input.removeAttribute('aria-invalid');
      });
    }

    volunteerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();

      let valid = true;
      const nameVal = nameInput.value.trim();
      const phoneVal = phoneInput ? phoneInput.value.trim() : '';
      const phoneDigits = phoneVal.replace(/\D/g, '');
      const emailVal = emailInput.value.trim();
      const cityVal = cityInput.value.trim();
      const helpVal = helpSelect.value;
      const noteVal = noteInput ? noteInput.value.trim() : '';

      if (nameVal.length < 2) {
        errName.textContent = 'Please enter your name (at least 2 characters).';
        nameInput.setAttribute('aria-invalid', 'true');
        valid = false;
      }

      if (phoneDigits.length < 10) {
        if (errPhone) errPhone.textContent = 'Please enter a valid 10-digit WhatsApp / mobile number.';
        if (phoneInput) phoneInput.setAttribute('aria-invalid', 'true');
        valid = false;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        errEmail.textContent = 'Please enter a valid email address.';
        emailInput.setAttribute('aria-invalid', 'true');
        valid = false;
      }

      if (cityVal.length < 2) {
        errCity.textContent = 'Please enter your city or town.';
        cityInput.setAttribute('aria-invalid', 'true');
        valid = false;
      }

      if (!valid) {
        const firstInvalid = volunteerForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const submitBtn = volunteerForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await Store.addVolunteer({
          name: nameVal,
          phone: phoneVal,
          email: emailVal,
          city: cityVal,
          helpMethod: helpVal,
          note: noteVal
        });

        renderVolunteerFeed();
        const waGroupUrl =
          (res && res.volunteer && res.volunteer.whatsappGroupUrl) ||
          (Store.getState().config && Store.getState().config.whatsappGroupUrl) ||
          'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2';
        if (volunteerWaBtn) {
          volunteerWaBtn.href = waGroupUrl;
        }
        volunteerSuccessMsg.innerHTML =
          `Thank you, <strong>${escapeHtml(nameVal)}</strong> (${escapeHtml(cityVal)}), for participating in our Ek Umeed group! ` +
          `Your registration for <strong>${escapeHtml(helpVal)}</strong> was received on <strong>${escapeHtml((res && res.volunteer && res.volunteer.date) || '')}</strong> and shared privately with our Admin team.`;

        volunteerForm.hidden = true;
        volunteerSuccess.hidden = false;
        volunteerSuccess.setAttribute('tabindex', '-1');
        volunteerSuccess.focus();
        showToast('Thanks for participating in Ek Umeed!');
      } catch (err) {
        errCity.textContent = err.message || 'Unable to register right now.';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    if (volunteerResetBtn) {
      volunteerResetBtn.addEventListener('click', () => {
        volunteerForm.reset();
        syncHelpSelection(helpSelect.value);
        clearErrors();
        volunteerSuccess.hidden = true;
        volunteerForm.hidden = false;
        nameInput.focus();
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. Transparency Page: Live Totals, Breakdown & Filterable Ledger
     ------------------------------------------------------------------------ */
  const ledgerTbody = document.getElementById('ledger-tbody');
  let renderTransparencyFn = null;

  if (ledgerTbody && Store) {
    const ledgerFilter = document.getElementById('ledger-filter');
    const ledgerSearch = document.getElementById('ledger-search');
    const breakdownEl = document.getElementById('trans-breakdown');

    function renderTransparency() {
      const state = Store.getState();
      const summary = state.summary;

      const hoursEl = document.getElementById('trans-hours');
      const kitsEl = document.getElementById('trans-kits');
      const mealsTreesEl = document.getElementById('trans-meals-trees');
      const supportersEl = document.getElementById('trans-supporters');

      if (hoursEl) hoursEl.textContent = `${summary.volunteerHours} hrs`;
      if (kitsEl) kitsEl.textContent = `${summary.studyAndHealthKits} kits`;
      if (mealsTreesEl) mealsTreesEl.textContent = `${summary.mealsAndTrees} units`;
      if (supportersEl) supportersEl.textContent = summary.totalSupporters.toLocaleString();

      if (breakdownEl) {
        breakdownEl.innerHTML = state.causes
          .map((c) => {
            const percent = pct(c.current, c.goal);
            return `
              <div>
                <div class="cause-meta" style="margin-top:0;">
                  <span>${escapeHtml(c.title)}</span>
                  <span class="cause-goal">${c.current} / ${c.goal} ${escapeHtml(c.unit)} (${percent}%)</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${percent}%;"></div>
                </div>
              </div>
            `;
          })
          .join('');
      }

      const catFilter = ledgerFilter ? ledgerFilter.value : 'all';
      const q = ledgerSearch ? ledgerSearch.value.trim().toLowerCase() : '';

      const rows = state.logs.filter((row) => {
        const catOk = catFilter === 'all' || row.category === catFilter;
        const textOk =
          !q ||
          row.activity.toLowerCase().includes(q) ||
          row.detail.toLowerCase().includes(q) ||
          row.city.toLowerCase().includes(q) ||
          row.contributor.toLowerCase().includes(q);
        return catOk && textOk;
      });

      if (!rows.length) {
        ledgerTbody.innerHTML =
          '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.75rem;">No activity recorded yet. Submit a pledge, volunteer registration, or awareness action to see live records here.</td></tr>';
      } else {
        ledgerTbody.innerHTML = rows
          .map(
            (r) => `
              <tr>
                <td>${escapeHtml(r.date)}</td>
                <td><span class="category-tag">${escapeHtml(r.category)}</span></td>
                <td><strong>${escapeHtml(r.activity)}</strong></td>
                <td>${escapeHtml(r.detail)}</td>
                <td>${escapeHtml(r.city)}</td>
                <td>${escapeHtml(r.contributor)}</td>
              </tr>
            `
          )
          .join('');
      }
    }

    renderTransparencyFn = renderTransparency;
    if (ledgerFilter) ledgerFilter.addEventListener('change', renderTransparency);
    if (ledgerSearch) ledgerSearch.addEventListener('input', renderTransparency);
  }

  function downloadReceiptPng(receipt) {
    if (!receipt) return;
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cream backdrop
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(0, 0, 960, 560);

    // Emerald border
    ctx.strokeStyle = '#154734';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 920, 520);

    // Top emerald header band
    ctx.fillStyle = '#154734';
    ctx.fillRect(25, 25, 910, 125);

    // Gold accent line
    ctx.fillStyle = '#F3B939';
    ctx.fillRect(25, 146, 910, 6);

    // Header text
    ctx.fillStyle = '#FCF9F2';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('Ek Umeed', 55, 86);
    ctx.font = '600 18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#F3B939';
    ctx.fillText('Small Contributions, Bigger Smiles.  •  Humanity Above Everything', 55, 120);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FCF9F2';
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.fillText('OFFICIAL SUPPORT RECEIPT', 905, 80);
    ctx.fillStyle = '#F3B939';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.fillText(receipt.receiptNo || 'EKU-2026-0001', 905, 114);

    // Body details (strictly no UPI ID or UTR number shown)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#10241A';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('Thank You for Supporting Ek Umeed!', 55, 206);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#DFD5BE';
    ctx.lineWidth = 2;
    ctx.fillRect(55, 232, 850, 200);
    ctx.strokeRect(55, 232, 850, 200);

    const rows = [
      ['Contributor Name:', `${receipt.name || '-'} (${receipt.city || '-'})`],
      ['Amount Contributed:', `₹ ${Number(receipt.amount || 0).toLocaleString()}`],
      ['Cause Supported:', receipt.causeLabel || 'Ek Umeed Community Fund'],
      ['Date & Time:', receipt.date || '-']
    ];

    rows.forEach((pair, idx) => {
      const y = 278 + idx * 44;
      ctx.fillStyle = '#42594D';
      ctx.font = '600 20px "Segoe UI", sans-serif';
      ctx.fillText(pair[0], 82, y);

      ctx.fillStyle = idx === 1 ? '#154734' : '#10241A';
      ctx.font = idx === 1 ? 'bold 24px "Segoe UI", sans-serif' : 'bold 20px "Segoe UI", sans-serif';
      ctx.fillText(String(pair[1]), 320, y);
    });

    // Footer note
    ctx.fillStyle = '#42594D';
    ctx.font = '600 16px "Segoe UI", sans-serif';
    ctx.fillText('Acknowledged by Founder Aryan Sharma & Co-Founder Chanderpal Singh  •  District Poonch, J&K to the World', 55, 476);
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillText('Verified Community Support Acknowledgement (Non-80G)  •  https://ek-umeed.onrender.com', 55, 504);

    const link = document.createElement('a');
    link.download = `Ek-Umeed-Receipt-${receipt.receiptNo || 'Support'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Receipt PNG downloaded!');
  }

  function buildWhatsappShareUrl(phone, text) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 10) {
      return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
    }
    if (digits.length >= 11) {
      return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
    }
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  }

  function buildWhatsappReceiptMsg(receipt) {
    return (
      `*Ek Umeed — Official Support Receipt*\n` +
      `Receipt No: ${receipt.receiptNo}\n` +
      `Contributor: ${receipt.name} (${receipt.city})\n` +
      `Amount: ₹${Number(receipt.amount || 0).toLocaleString()}\n` +
      `Cause: ${receipt.causeLabel}\n` +
      `Date & Time: ${receipt.date}\n\n` +
      `Thank you for supporting Ek Umeed!\n` +
      `"Small Contributions, Bigger Smiles." — Aryan Sharma & Chanderpal Singh (District Poonch, J&K)`
    );
  }

  function buildVolunteerThanksMsg(vol, waGroupUrl) {
    return (
      `Hi ${vol.name}, thanks for participating in our Ek Umeed group!\n\n` +
      `We received your volunteer registration (${vol.helpMethod}, ${vol.city}) on ${vol.date}.\n` +
      (waGroupUrl ? `Join our Official Ek Umeed Community WhatsApp Group: ${waGroupUrl}\n\n` : '\n') +
      `— Team Ek Umeed (Aryan Sharma & Chanderpal Singh)`
    );
  }

  /* ------------------------------------------------------------------------
     8. Direct UPI Support QR, Anonymous Score Counter & WhatsApp Group Panel
     ------------------------------------------------------------------------ */
  const upiQrImg = document.getElementById('upi-qr-img');
  let selectedUpiAmt = '';

  function renderDirectSupport() {
    if (!Store || !upiQrImg) return;
    const state = Store.getState();
    const cfg = state.config || {};
    const upiId = cfg.upiId || 'aryansharma309242-2@oksbi';
    const upiName = cfg.upiName || 'Aryan Sharma - Ek Umeed';

    const upiIdText = document.getElementById('upi-id-text');
    const upiRecipientLabel = document.getElementById('upi-recipient-label');
    const upiPayLink = document.getElementById('upi-pay-link');

    if (upiIdText) upiIdText.textContent = upiId;
    if (upiRecipientLabel) upiRecipientLabel.textContent = upiName;

    const amtParam = selectedUpiAmt ? `&am=${encodeURIComponent(selectedUpiAmt)}` : '';
    const qrUrl = `/api/qr?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}${amtParam}`;
    if (upiQrImg.getAttribute('src') !== qrUrl) {
      upiQrImg.setAttribute('src', qrUrl);
    }

    if (upiPayLink) {
      upiPayLink.href = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&cu=INR&tn=${encodeURIComponent('Ek Umeed Community Support')}${amtParam}`;
    }

    const waActive = document.getElementById('wa-group-active');
    const waPending = document.getElementById('wa-group-pending');
    const waJoinLink = document.getElementById('wa-group-join-link');
    const waInput = document.getElementById('wa-group-input');
    const waMembersInput = document.getElementById('wa-members-input');
    const summary = state.summary || {};

    const waMembers = typeof summary.whatsappMembers === 'number' ? summary.whatsappMembers : 37;
    const membersJoined = (summary.volunteerCount || 0) + (summary.totalSupporters || 0);

    const fWa = document.getElementById('founders-wa-members');
    const fMem = document.getElementById('founders-members-joined');
    const pWa = document.getElementById('panel-wa-members');
    const pMem = document.getElementById('panel-members-joined');

    if (fWa) fWa.textContent = waMembers.toLocaleString();
    if (fMem) fMem.textContent = membersJoined.toLocaleString();
    if (pWa) pWa.textContent = waMembers.toLocaleString();
    if (pMem) pMem.textContent = membersJoined.toLocaleString();

    // Update Anonymous Score Tracker (counts only; zero donor details)
    const regCount = Number(summary.upiRegisteredCount || 0);
    const verCount = Number(summary.upiContributionsCount || 0);
    const scoreBadge = document.getElementById('contrib-score-badge');
    const scoreCountEl = document.getElementById('contrib-score-count');
    const verifiedCountEl = document.getElementById('contrib-verified-count');
    if (scoreBadge) scoreBadge.textContent = `${regCount} Contribution${regCount === 1 ? '' : 's'}`;
    if (scoreCountEl) scoreCountEl.textContent = regCount.toLocaleString();
    if (verifiedCountEl) verifiedCountEl.textContent = verCount.toLocaleString();

    const myContribBox = document.getElementById('my-contrib-box');
    if (myContribBox) {
      let lastMine = null;
      try {
        const rawMine = window.localStorage.getItem('ek_umeed_last_contrib');
        if (rawMine) lastMine = JSON.parse(rawMine);
      } catch (e) {}
      if (lastMine && lastMine.receiptNo) {
        const st = lastMine.status || 'pending';
        myContribBox.hidden = false;
        if (st === 'verified') {
          myContribBox.style.background = 'var(--success-bg)';
          myContribBox.style.borderColor = 'var(--success-border)';
          myContribBox.style.color = 'var(--success-text)';
          myContribBox.innerHTML = lastMine.wantReceipt
            ? `<strong>&#10003; Approved (${escapeHtml(lastMine.receiptNo)}):</strong> Admin verified your contribution and your Official Receipt has been sent to your WhatsApp number.`
            : `<strong>&#10003; Approved (${escapeHtml(lastMine.receiptNo)}):</strong> Thank you! Admin verified your contribution.`;
        } else if (st === 'rejected') {
          myContribBox.style.background = '#FDECEC';
          myContribBox.style.borderColor = '#E6A2A2';
          myContribBox.style.color = '#7D1919';
          myContribBox.innerHTML =
            `<strong>Not Verified (${escapeHtml(lastMine.receiptNo)}):</strong> This payment claim could not be matched in bank/GPay records.`;
        } else {
          myContribBox.style.background = 'var(--gold-100)';
          myContribBox.style.borderColor = '#ECD189';
          myContribBox.style.color = '#6E4A00';
          myContribBox.innerHTML = lastMine.wantReceipt
            ? `<strong>Pending Admin Approval (${escapeHtml(lastMine.receiptNo)}):</strong> Thank you! Once Admin approves your payment, your receipt will be sent to your WhatsApp number.`
            : `<strong>Pending Admin Approval (${escapeHtml(lastMine.receiptNo)}):</strong> Thank you! Your contribution has been added to our live counter and queued for Admin review.`;
        }
      } else {
        myContribBox.hidden = true;
      }
    }

    const waUrl = cfg.whatsappGroupUrl || 'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2';
    document.querySelectorAll('.js-wa-join-btn').forEach((btn) => {
      btn.href = waUrl;
    });

    if (waMembersInput && document.activeElement !== waMembersInput && waMembersInput.value === '') {
      waMembersInput.value = String(waMembers);
    }

    if (waUrl) {
      if (waJoinLink) waJoinLink.href = waUrl;
      if (waActive) waActive.hidden = false;
      if (waPending) waPending.hidden = true;
      if (waInput && document.activeElement !== waInput && !waInput.value) {
        waInput.value = waUrl;
      }
    } else {
      if (waActive) waActive.hidden = true;
      if (waPending) waPending.hidden = false;
    }
  }

  if (upiQrImg) {
    document.querySelectorAll('.js-upi-amt').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedUpiAmt = btn.getAttribute('data-amt') || '';
        document.querySelectorAll('.js-upi-amt').forEach((b) => b.classList.toggle('is-active', b === btn));
        const amtInput = document.getElementById('upi-contrib-amt');
        if (amtInput && selectedUpiAmt) {
          amtInput.value = selectedUpiAmt;
        }
        renderDirectSupport();
      });
    });

    const wantReceiptCheck = document.getElementById('upi-want-receipt');
    const phoneWrap = document.getElementById('upi-phone-wrap');
    const phoneInputEl = document.getElementById('upi-contrib-phone');
    if (wantReceiptCheck && phoneWrap) {
      wantReceiptCheck.addEventListener('change', () => {
        const checked = wantReceiptCheck.checked;
        phoneWrap.hidden = !checked;
        if (phoneInputEl) {
          phoneInputEl.required = checked;
          if (checked) phoneInputEl.focus();
          else phoneInputEl.value = '';
        }
      });
    }

    const upiRecordForm = document.getElementById('upi-record-form');
    if (upiRecordForm) {
      upiRecordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('upi-record-error');
        const okEl = document.getElementById('upi-record-success');
        const nameEl = document.getElementById('upi-contrib-name');
        const cityEl = document.getElementById('upi-contrib-city');
        const amtEl = document.getElementById('upi-contrib-amt');
        const causeEl = document.getElementById('upi-contrib-cause');
        const refEl = document.getElementById('upi-contrib-ref');

        if (errEl) errEl.textContent = '';
        if (okEl) okEl.textContent = '';

        const nameVal = nameEl ? nameEl.value.trim() : '';
        const cityVal = cityEl ? cityEl.value.trim() : '';
        const amtVal = amtEl ? Number(amtEl.value) : 0;
        const causeVal = causeEl ? causeEl.value : 'Ek Umeed Community Fund';
        const refVal = refEl ? refEl.value.trim() : '';
        const wantReceipt = Boolean(wantReceiptCheck && wantReceiptCheck.checked);
        const phoneVal = phoneInputEl ? phoneInputEl.value.trim() : '';
        const phoneDigits = phoneVal.replace(/\D/g, '');

        if (nameVal.length < 2) {
          if (errEl) errEl.textContent = 'Please enter your name (at least 2 characters).';
          if (nameEl) nameEl.focus();
          return;
        }
        if (cityVal.length < 2) {
          if (errEl) errEl.textContent = 'Please enter your city.';
          if (cityEl) cityEl.focus();
          return;
        }
        if (!amtVal || amtVal < 1) {
          if (errEl) errEl.textContent = 'Please enter the amount contributed (INR 1 or more).';
          if (amtEl) amtEl.focus();
          return;
        }
        if (refVal.length < 6) {
          if (errEl) errEl.textContent = 'Please enter your UPI Ref / UTR number (at least 6 digits/characters).';
          if (refEl) refEl.focus();
          return;
        }
        if (wantReceipt && phoneDigits.length < 10) {
          if (errEl) errEl.textContent = 'Please enter a valid 10-digit WhatsApp mobile number for your receipt.';
          if (phoneInputEl) phoneInputEl.focus();
          return;
        }

        const submitBtn = upiRecordForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
          const res = await Store.addContribution({
            name: nameVal,
            city: cityVal,
            phone: wantReceipt ? phoneVal : '',
            wantReceipt,
            amount: Math.floor(amtVal),
            causeLabel: causeVal,
            refNote: refVal
          });
          const sub = (res && res.submission) || null;
          upiRecordForm.reset();
          if (phoneWrap) phoneWrap.hidden = true;
          if (phoneInputEl) phoneInputEl.required = false;

          if (sub && sub.receiptNo) {
            try {
              window.localStorage.setItem(
                'ek_umeed_last_contrib',
                JSON.stringify({
                  receiptNo: sub.receiptNo,
                  wantReceipt: Boolean(sub.wantReceipt),
                  status: sub.status || 'pending'
                })
              );
            } catch (err) {}
          }
          renderActivePage();
          if (okEl) {
            okEl.textContent = `Submitted (${sub ? sub.receiptNo : ''})! Details sent privately to Admin and live counter updated.`;
          }
          showToast('Contribution recorded & counter updated!');
        } catch (err) {
          if (errEl) errEl.textContent = err.message || 'Could not record contribution right now.';
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    const copyUpiBtn = document.getElementById('copy-upi-btn');
    if (copyUpiBtn) {
      copyUpiBtn.addEventListener('click', () => {
        const upiText = document.getElementById('upi-id-text')?.textContent.trim() || 'aryansharma309242-2@oksbi';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(upiText)
            .then(() => showToast(`UPI ID copied: ${upiText}`))
            .catch(() => showToast(`UPI ID: ${upiText}`));
        } else {
          showToast(`UPI ID: ${upiText}`);
        }
      });
    }

    const waConfigForm = document.getElementById('wa-config-form');
    if (waConfigForm) {
      waConfigForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const waAdminPin = document.getElementById('wa-admin-pin');
        const waInput = document.getElementById('wa-group-input');
        const waMembersInput = document.getElementById('wa-members-input');
        const waMsg = document.getElementById('wa-config-msg');
        const adminPin = waAdminPin ? waAdminPin.value.trim() : '';
        const url = waInput ? waInput.value.trim() : '';
        const membersCount = waMembersInput ? Number(waMembersInput.value) : 0;
        if (waMsg) waMsg.textContent = '';

        if (!adminPin) {
          if (waMsg) waMsg.textContent = 'Enter Coordinator PIN first.';
          return;
        }
        if (!url) {
          if (waMsg) waMsg.textContent = 'Please paste a https://chat.whatsapp.com/... invite link.';
          return;
        }
        if (Number.isNaN(membersCount) || membersCount < 0) {
          if (waMsg) waMsg.textContent = 'Enter a valid member count (0 or more).';
          return;
        }

        const state = Store.getState();
        const cfg = state.config || {};
        try {
          await Store.saveConfig({
            adminPin,
            upiId: cfg.upiId || 'aryansharma309242-2@oksbi',
            upiName: cfg.upiName || 'Aryan Sharma - Ek Umeed',
            whatsappGroupUrl: url,
            whatsappMembers: Math.floor(membersCount)
          });
          renderDirectSupport();
          if (waAdminPin) waAdminPin.value = '';
          if (waMsg) waMsg.textContent = 'WhatsApp Group info saved and live!';
          showToast('WhatsApp Group info updated!');
        } catch (err) {
          if (waMsg) waMsg.textContent = err.message || 'Invalid PIN or WhatsApp info.';
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     9. Private Admin & Payment Verifier Portal (verify.html)
     ------------------------------------------------------------------------ */
  const verifierForm = document.getElementById('verifier-login-form');
  if (verifierForm && Store) {
    const verifierPinInput = document.getElementById('verifier-pin-input');
    const verifierErr = document.getElementById('verifier-error');
    const verifierDeliveryBox = document.getElementById('verifier-delivery-box');
    const verifierWrap = document.getElementById('verifier-queue-wrap');
    const verifierList = document.getElementById('verifier-list');
    const verifierVerifiedList = document.getElementById('verifier-verified-list');
    const verifierVolunteersList = document.getElementById('verifier-volunteers-list');
    const verifierBadge = document.getElementById('verifier-pending-badge');
    const verifierVerifiedBadge = document.getElementById('verifier-verified-badge');
    const verifierVolunteersBadge = document.getElementById('verifier-volunteers-badge');
    const verifierRefreshBtn = document.getElementById('verifier-refresh-btn');
    const monthFilterEl = document.getElementById('admin-month-filter');
    const monthlyTbody = document.getElementById('admin-monthly-tbody');
    const serverTimeEl = document.getElementById('admin-server-time');
    const statPendingEl = document.getElementById('admin-stat-pending');
    const statVerifiedCountEl = document.getElementById('admin-stat-verified-count');
    const statVerifiedAmtEl = document.getElementById('admin-stat-verified-amt');
    const statVolunteersEl = document.getElementById('admin-stat-volunteers');

    const adminModal = document.getElementById('admin-receipt-modal');
    const adminCloseBtn = document.getElementById('admin-receipt-close-btn');
    const adminDownloadBtn = document.getElementById('admin-download-receipt-btn');
    const adminWaBtn = document.getElementById('admin-whatsapp-receipt-btn');

    let activeVerifyPin = '';
    let activeMonthFilter = 'all';
    let activeAdminReceipt = null;
    let latestWaGroupUrl = 'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2';

    function openAdminReceiptModal(receipt) {
      if (!adminModal || !receipt) return;
      activeAdminReceipt = receipt;
      const aNo = document.getElementById('admin-receipt-no');
      const aName = document.getElementById('admin-receipt-name');
      const aCity = document.getElementById('admin-receipt-city');
      const aAmt = document.getElementById('admin-receipt-amount');
      const aCause = document.getElementById('admin-receipt-cause');
      const aDate = document.getElementById('admin-receipt-date');

      if (aNo) aNo.textContent = receipt.receiptNo || '-';
      if (aName) aName.textContent = receipt.name || '-';
      if (aCity) aCity.textContent = receipt.city || '-';
      if (aAmt) aAmt.textContent = `₹${Number(receipt.amount || 0).toLocaleString()}`;
      if (aCause) aCause.textContent = receipt.causeLabel || 'Ek Umeed Community Fund';
      if (aDate) aDate.textContent = receipt.date || '-';

      if (adminWaBtn) {
        adminWaBtn.href = buildWhatsappShareUrl(receipt.phone, buildWhatsappReceiptMsg(receipt));
      }

      adminModal.hidden = false;
      adminModal.classList.add('is-open');
      if (adminCloseBtn) adminCloseBtn.focus();
    }

    function closeAdminReceiptModal() {
      if (!adminModal) return;
      adminModal.classList.remove('is-open');
      adminModal.hidden = true;
    }

    if (adminCloseBtn) adminCloseBtn.addEventListener('click', closeAdminReceiptModal);
    if (adminModal) {
      adminModal.addEventListener('click', (e) => {
        if (e.target === adminModal) closeAdminReceiptModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && adminModal.classList.contains('is-open')) closeAdminReceiptModal();
      });
    }
    if (adminDownloadBtn) {
      adminDownloadBtn.addEventListener('click', () => downloadReceiptPng(activeAdminReceipt));
    }

    function renderDeliveryPanel(receipt) {
      if (!verifierDeliveryBox) return;
      if (!receipt) {
        verifierDeliveryBox.hidden = true;
        verifierDeliveryBox.innerHTML = '';
        return;
      }

      const donorMsg = buildWhatsappReceiptMsg(receipt);
      const waHref = buildWhatsappShareUrl(receipt.phone, donorMsg);
      const hasPhone = Boolean(String(receipt.phone || '').replace(/\D/g, '').length >= 10);

      verifierDeliveryBox.hidden = false;
      verifierDeliveryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
          <div>
            <span class="badge-gold">Approved &bull; Live IST Receipt Ready</span>
            <h3 style="margin:0.35rem 0 0.2rem; font-size:1.15rem;">${escapeHtml(receipt.name)} (${escapeHtml(receipt.city)}) &bull; ${escapeHtml(receipt.receiptNo)} &bull; &#8377;${Number(receipt.amount || 0).toLocaleString()}</h3>
            <p style="margin:0; font-size:0.86rem; color:var(--text-muted);">
              <strong>Verified Time:</strong> ${escapeHtml(receipt.date)} &bull;
              ${hasPhone ? `<strong>Donor WhatsApp:</strong> ${escapeHtml(receipt.phone)}` : 'Donor did not request WhatsApp receipt.'}
            </p>
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.6rem;">
          <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Send Receipt on WhatsApp Now</a>
          <button type="button" class="btn btn-gold btn-sm js-delivery-png">Download Receipt (PNG)</button>
          <button type="button" class="btn btn-outline btn-sm js-copy-delivery">Copy Receipt Text</button>
        </div>
      `;

      const pngBtn = verifierDeliveryBox.querySelector('.js-delivery-png');
      if (pngBtn) {
        pngBtn.addEventListener('click', () => downloadReceiptPng(receipt));
      }
      const copyBtn = verifierDeliveryBox.querySelector('.js-copy-delivery');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard
              .writeText(donorMsg)
              .then(() => showToast('Receipt text copied!'))
              .catch(() => showToast('Copy failed — copy manually above.'));
          }
        });
      }
    }

    function renderAdminDashboard(res) {
      if (verifierWrap) verifierWrap.hidden = false;
      const summary = res.adminSummary || {};
      const monthlyStats = Array.isArray(res.monthlyStats) ? res.monthlyStats : [];
      const pending = Array.isArray(res.pending) ? res.pending : [];
      const verified = Array.isArray(res.verified) ? res.verified : [];
      const volunteers = Array.isArray(res.volunteers) ? res.volunteers : [];

      if (res.whatsappGroupUrl) {
        latestWaGroupUrl = res.whatsappGroupUrl;
      }

      if (serverTimeEl && res.serverTime) {
        serverTimeEl.textContent = `Live IST Time: ${res.serverTime}`;
      }
      if (statPendingEl) statPendingEl.textContent = Number(summary.pendingCount || 0).toLocaleString();
      if (statVerifiedCountEl) statVerifiedCountEl.textContent = Number(summary.verifiedCount || 0).toLocaleString();
      if (statVerifiedAmtEl) statVerifiedAmtEl.textContent = `₹${Number(summary.totalVerifiedAmount || 0).toLocaleString()}`;
      if (statVolunteersEl) statVolunteersEl.textContent = Number(summary.volunteerCount || 0).toLocaleString();

      if (verifierBadge) verifierBadge.textContent = `${pending.length} Pending`;
      if (verifierVerifiedBadge) verifierVerifiedBadge.textContent = `${verified.length} Verified`;
      if (verifierVolunteersBadge) verifierVolunteersBadge.textContent = `${volunteers.length} Volunteers`;

      if (monthFilterEl) {
        const current = activeMonthFilter || 'all';
        monthFilterEl.innerHTML =
          '<option value="all">All Months</option>' +
          monthlyStats
            .map(
              (m) =>
                `<option value="${escapeHtml(m.monthKey)}"${m.monthKey === current ? ' selected' : ''}>${escapeHtml(m.monthLabel)}</option>`
            )
            .join('');
      }

      if (monthlyTbody) {
        if (!monthlyStats.length) {
          monthlyTbody.innerHTML =
            '<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:1.25rem;">No monthly records yet.</td></tr>';
        } else {
          monthlyTbody.innerHTML = monthlyStats
            .map(
              (m) => `
                <tr>
                  <td><strong>${escapeHtml(m.monthLabel)}</strong></td>
                  <td>${Number(m.verifiedPaymentsCount || 0).toLocaleString()}</td>
                  <td><strong>&#8377;${Number(m.verifiedAmount || 0).toLocaleString()}</strong></td>
                  <td>${Number(m.pendingPaymentsCount || 0).toLocaleString()}</td>
                  <td>${Number(m.volunteersCount || 0).toLocaleString()}</td>
                </tr>
              `
            )
            .join('');
        }
      }

      if (verifierList) {
        if (!pending.length) {
          verifierList.innerHTML =
            '<div class="card" style="text-align:center; padding:2rem;"><h3>All caught up!</h3><p style="margin:0;">No pending UPI claims waiting for verification right now.</p></div>';
        } else {
          verifierList.innerHTML = pending
            .map(
              (p) => `
                <article class="card">
                  <div class="card-top" style="margin-bottom:0.5rem;">
                    <span class="category-tag">${escapeHtml(p.receiptNo)}</span>
                    <span class="badge-gold">&#8377;${Number(p.amount).toLocaleString()}</span>
                  </div>
                  <h3 style="margin-bottom:0.25rem;">${escapeHtml(p.name)} <span style="font-size:0.9rem; font-weight:600; color:var(--text-muted);">(${escapeHtml(p.city)})</span></h3>
                  <p style="margin:0 0 0.5rem; font-size:0.92rem;">
                    <strong>UTR / Ref No:</strong> <code>${escapeHtml(p.refNote)}</code><br />
                    <strong>Cause:</strong> ${escapeHtml(p.causeLabel)} &bull; <strong>Submitted:</strong> ${escapeHtml(p.submittedAt || p.date)}<br />
                    <strong>WhatsApp Receipt:</strong> ${p.phone ? escapeHtml(p.phone) : 'Not requested'}
                  </p>
                  <div class="card-footer" style="padding-top:0.75rem;">
                    <button type="button" class="btn btn-primary btn-sm js-verify-decision" data-id="${escapeHtml(p.id)}" data-action="approve">&#10003; ${p.phone ? 'Approve &amp; Send WhatsApp Receipt' : 'Approve Payment'}</button>
                    <button type="button" class="btn btn-outline btn-sm js-verify-decision" data-id="${escapeHtml(p.id)}" data-action="reject" style="border-color:#9B2226; color:#9B2226;">&#10005; Reject</button>
                  </div>
                </article>
              `
            )
            .join('');
        }
      }

      if (verifierVerifiedList) {
        if (!verified.length) {
          verifierVerifiedList.innerHTML =
            '<div class="card" style="text-align:center; padding:1.5rem;"><p style="margin:0; color:var(--text-muted);">No verified contributions found for this period.</p></div>';
        } else {
          verifierVerifiedList.innerHTML = verified
            .map((v) => {
              const waHref = buildWhatsappShareUrl(v.phone, buildWhatsappReceiptMsg(v));
              return `
                <article class="card">
                  <div class="card-top" style="margin-bottom:0.45rem;">
                    <span class="category-tag">${escapeHtml(v.receiptNo)}</span>
                    <span class="badge-gold">&#8377;${Number(v.amount).toLocaleString()}</span>
                  </div>
                  <h3 style="margin-bottom:0.2rem; font-size:1.08rem;">${escapeHtml(v.name)} <span style="font-size:0.88rem; font-weight:600; color:var(--text-muted);">(${escapeHtml(v.city)})</span></h3>
                  <p style="margin:0 0 0.65rem; font-size:0.88rem; color:var(--text-muted);">
                    ${escapeHtml(v.causeLabel)} &bull; <strong>Verified:</strong> ${escapeHtml(v.date)}
                    ${v.phone ? ` &bull; WhatsApp: ${escapeHtml(v.phone)}` : ''}
                  </p>
                  <div class="card-footer" style="padding-top:0.65rem;">
                    <button type="button" class="btn btn-primary btn-sm js-admin-view-receipt" data-id="${escapeHtml(v.id)}">View / Download Receipt</button>
                    ${v.phone ? `<a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">Send on WhatsApp</a>` : ''}
                  </div>
                </article>
              `;
            })
            .join('');
        }
      }

      if (verifierVolunteersList) {
        if (!volunteers.length) {
          verifierVolunteersList.innerHTML =
            '<div class="card" style="text-align:center; padding:1.5rem;"><p style="margin:0; color:var(--text-muted);">No volunteer registrations found for this period.</p></div>';
        } else {
          verifierVolunteersList.innerHTML = volunteers
            .map((vol) => {
              const waThankHref = buildWhatsappShareUrl(
                vol.phone,
                buildVolunteerThanksMsg(vol, latestWaGroupUrl)
              );
              return `
                <article class="card">
                  <div class="card-top" style="margin-bottom:0.45rem;">
                    <span class="category-tag">${escapeHtml(vol.helpMethod)}</span>
                    <span class="badge-gold">${escapeHtml(vol.city)}</span>
                  </div>
                  <h3 style="margin-bottom:0.2rem; font-size:1.08rem;">${escapeHtml(vol.name)}</h3>
                  <p style="margin:0 0 0.65rem; font-size:0.88rem; color:var(--text-muted);">
                    <strong>Mobile / WhatsApp:</strong> ${vol.phone ? escapeHtml(vol.phone) : 'Not provided'} &bull;
                    <strong>Email:</strong> ${escapeHtml(vol.email)}<br />
                    <strong>Registered:</strong> ${escapeHtml(vol.date)}
                    ${vol.note ? `<br /><strong>Notes:</strong> ${escapeHtml(vol.note)}` : ''}
                  </p>
                  <div class="card-footer" style="padding-top:0.65rem;">
                    <a href="${escapeHtml(waThankHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Send Thanks on WhatsApp</a>
                  </div>
                </article>
              `;
            })
            .join('');
        }
      }
    }

    async function loadPending() {
      if (!activeVerifyPin) return;
      if (verifierErr) verifierErr.textContent = '';
      try {
        const res = await Store.getPendingContributions(activeVerifyPin, activeMonthFilter);
        renderAdminDashboard(res);
      } catch (err) {
        if (verifierWrap) verifierWrap.hidden = true;
        if (verifierErr) verifierErr.textContent = err.message || 'Invalid Admin / Verifier PIN.';
      }
    }

    verifierForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      activeVerifyPin = verifierPinInput ? verifierPinInput.value.trim() : '';
      if (!activeVerifyPin) {
        if (verifierErr) verifierErr.textContent = 'Please enter your Admin / Verifier PIN.';
        return;
      }
      await loadPending();
    });

    if (verifierRefreshBtn) {
      verifierRefreshBtn.addEventListener('click', loadPending);
    }

    if (monthFilterEl) {
      monthFilterEl.addEventListener('change', () => {
        activeMonthFilter = monthFilterEl.value || 'all';
        loadPending();
      });
    }

    async function handleQueueClick(e) {
      const viewBtn = e.target.closest('.js-admin-view-receipt');
      if (viewBtn) {
        const id = Number(viewBtn.getAttribute('data-id'));
        viewBtn.disabled = true;
        try {
          const res = await Store.adminViewReceipt(id, activeVerifyPin);
          if (res && res.receipt) openAdminReceiptModal(res.receipt);
        } catch (err) {
          showToast(err.message || 'Could not load receipt.');
        } finally {
          viewBtn.disabled = false;
        }
        return;
      }

      const btn = e.target.closest('.js-verify-decision');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-id'));
      const action = btn.getAttribute('data-action');
      btn.disabled = true;
      try {
        const res = await Store.decideContribution(id, action, activeVerifyPin, activeMonthFilter);
        renderAdminDashboard(res);
        if (res.approvedReceipt) {
          renderDeliveryPanel(res.approvedReceipt);
          const phoneDigits = String(res.approvedReceipt.phone || '').replace(/\D/g, '');
          if (phoneDigits.length >= 10) {
            const waUrl = buildWhatsappShareUrl(res.approvedReceipt.phone, buildWhatsappReceiptMsg(res.approvedReceipt));
            window.open(waUrl, '_blank', 'noopener,noreferrer');
          }
          showToast('Payment approved! Receipt ready for WhatsApp.');
        } else {
          renderDeliveryPanel(null);
          showToast('Claim rejected.');
        }
      } catch (err) {
        showToast(err.message || 'Action failed.');
        btn.disabled = false;
      }
    }

    if (verifierList) verifierList.addEventListener('click', handleQueueClick);
    if (verifierVerifiedList) verifierVerifiedList.addEventListener('click', handleQueueClick);
  }

  /* ------------------------------------------------------------------------
     10. Real-Time Polling Sync
     ------------------------------------------------------------------------ */
  function renderActivePage() {
    renderHome();
    renderDirectSupport();
    if (renderCausesFn) renderCausesFn();
    if (syncAwarenessFn) syncAwarenessFn();
    if (renderVolunteerFeedFn) renderVolunteerFeedFn();
    if (renderTransparencyFn) renderTransparencyFn();
  }

  async function syncMyReceiptStatus() {
    if (!Store) return;
    try {
      const raw = window.localStorage.getItem('ek_umeed_last_contrib');
      if (!raw) return;
      const lastMine = JSON.parse(raw);
      if (lastMine && lastMine.receiptNo && lastMine.status === 'pending') {
        const st = await Store.getReceiptStatus(lastMine.receiptNo);
        if (st && st.status && st.status !== lastMine.status) {
          lastMine.status = st.status;
          window.localStorage.setItem('ek_umeed_last_contrib', JSON.stringify(lastMine));
          if (st.status === 'verified') {
            showToast(`Your contribution (${lastMine.receiptNo}) is Verified by Admin!`);
          }
        }
      }
    } catch (e) {}
  }

  async function initAndPoll() {
    if (!Store) return;
    try {
      await Store.refresh();
      await syncMyReceiptStatus();
      renderActivePage();
    } catch (err) {
      showToast('Open via http://127.0.0.1:5500 for live database sync.');
    }

    setInterval(async () => {
      if (document.hidden) return;
      try {
        await Store.refresh();
        await syncMyReceiptStatus();
        renderActivePage();
      } catch (e) {
        // ignore transient poll errors
      }
    }, 5000);
  }

  initAndPoll();
})();
