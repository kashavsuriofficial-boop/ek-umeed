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
     0. K Groups 1-Second Opening Splash
     ------------------------------------------------------------------------ */
  const kSplash = document.getElementById('k-groups-splash');
  if (kSplash) {
    setTimeout(() => {
      kSplash.classList.add('is-leaving');
      setTimeout(() => {
        kSplash.hidden = true;
      }, 520);
    }, 1000);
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
     6. Get Involved Page: Role Sync, Registration & Live Roster Feed
     ------------------------------------------------------------------------ */
  const volunteerForm = document.getElementById('volunteer-form');
  let renderVolunteerFeedFn = null;

  if (volunteerForm && Store) {
    const helpChoices = document.querySelectorAll('.js-help-choice');
    const helpSelect = document.getElementById('vol-help');
    const volunteerSuccess = document.getElementById('volunteer-success');
    const volunteerSuccessMsg = document.getElementById('volunteer-success-msg');
    const volunteerResetBtn = document.getElementById('volunteer-reset-btn');
    const volunteerFeed = document.getElementById('volunteer-feed');
    const volunteerTotalBadge = document.getElementById('volunteer-total-badge');

    const nameInput = document.getElementById('vol-name');
    const emailInput = document.getElementById('vol-email');
    const cityInput = document.getElementById('vol-city');
    const noteInput = document.getElementById('vol-note');

    const errName = document.getElementById('err-name');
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
      if (volunteerTotalBadge) {
        volunteerTotalBadge.textContent = `${state.summary.volunteerCount} Active`;
      }
      if (volunteerFeed) {
        if (!state.volunteers.length) {
          volunteerFeed.innerHTML =
            '<li class="feed-item" style="color:var(--text-muted); text-align:center;">No volunteers registered yet. Be the first to join!</li>';
          return;
        }
        volunteerFeed.innerHTML = state.volunteers
          .slice(0, 6)
          .map(
            (v) => `
              <li class="feed-item">
                <div class="feed-item-top">
                  <strong>${escapeHtml(v.name)}</strong>
                  <span class="category-tag">${escapeHtml(v.city)}</span>
                </div>
                <div style="font-size:0.86rem; font-weight:700; color:var(--green-700);">${escapeHtml(v.helpMethod)}</div>
                ${v.note ? `<div style="font-size:0.84rem; color:var(--text-muted); margin-top:0.2rem;">${escapeHtml(v.note)}</div>` : ''}
              </li>
            `
          )
          .join('');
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
      [errName, errEmail, errCity].forEach((el) => {
        if (el) el.textContent = '';
      });
      [nameInput, emailInput, cityInput].forEach((input) => {
        if (input) input.removeAttribute('aria-invalid');
      });
    }

    volunteerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();

      let valid = true;
      const nameVal = nameInput.value.trim();
      const emailVal = emailInput.value.trim();
      const cityVal = cityInput.value.trim();
      const helpVal = helpSelect.value;
      const noteVal = noteInput ? noteInput.value.trim() : '';

      if (nameVal.length < 2) {
        errName.textContent = 'Please enter your name (at least 2 characters).';
        nameInput.setAttribute('aria-invalid', 'true');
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
        await Store.addVolunteer({
          name: nameVal,
          email: emailVal,
          city: cityVal,
          helpMethod: helpVal,
          note: noteVal
        });

        renderVolunteerFeed();
        volunteerSuccessMsg.innerHTML =
          `Thank you, <strong>${escapeHtml(nameVal)}</strong> from <strong>${escapeHtml(cityVal)}</strong>! ` +
          `You are now registered under <strong>${escapeHtml(helpVal)}</strong> and saved to our live community database.`;

        volunteerForm.hidden = true;
        volunteerSuccess.hidden = false;
        volunteerSuccess.setAttribute('tabindex', '-1');
        volunteerSuccess.focus();
        showToast('Volunteer registered live!');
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

  /* ------------------------------------------------------------------------
     8. Direct UPI Support QR & WhatsApp Group Side Panel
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

    const upiTotalBadge = document.getElementById('upi-total-badge');
    const upiRecentList = document.getElementById('upi-recent-list');
    const myContribBox = document.getElementById('my-contrib-box');
    const contribs = Array.isArray(state.upiContributions) ? state.upiContributions : [];

    if (myContribBox) {
      let lastMine = null;
      try {
        const rawMine = window.localStorage.getItem('ek_umeed_last_contrib');
        if (rawMine) lastMine = JSON.parse(rawMine);
      } catch (e) {}
      if (lastMine && lastMine.name) {
        const st = lastMine.status || 'pending';
        myContribBox.hidden = false;
        if (st === 'verified') {
          myContribBox.style.background = 'var(--success-bg)';
          myContribBox.style.borderColor = 'var(--success-border)';
          myContribBox.style.color = 'var(--success-text)';
          myContribBox.innerHTML =
            `<div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">` +
            `<div><strong>&#10003; Verified Contribution:</strong> ${escapeHtml(lastMine.name)} &bull; &#8377;${Number(lastMine.amount).toLocaleString()} (${escapeHtml(lastMine.causeLabel)})</div>` +
            `<button type="button" class="btn btn-primary btn-sm js-open-my-receipt">My Official Receipt (${escapeHtml(lastMine.receiptNo || '')})</button>` +
            `</div>`;
        } else if (st === 'rejected') {
          myContribBox.style.background = '#FDECEC';
          myContribBox.style.borderColor = '#E6A2A2';
          myContribBox.style.color = '#7D1919';
          myContribBox.innerHTML =
            `<strong>Not Verified (${escapeHtml(lastMine.receiptNo || '')}):</strong> UTR <code>${escapeHtml(lastMine.refNote || '')}</code> could not be matched in GPay/SBI records.`;
        } else {
          myContribBox.style.background = 'var(--gold-100)';
          myContribBox.style.borderColor = '#ECD189';
          myContribBox.style.color = '#6E4A00';
          myContribBox.innerHTML =
            `<strong>Pending Verification (${escapeHtml(lastMine.receiptNo || '')}):</strong> ${escapeHtml(lastMine.name)} &bull; &#8377;${Number(lastMine.amount).toLocaleString()} (UTR: <code>${escapeHtml(lastMine.refNote || '')}</code>). Your Official Receipt unlocks automatically once verified in GPay/SBI.`;
        }
      } else {
        myContribBox.hidden = true;
      }
    }

    if (upiTotalBadge) {
      upiTotalBadge.textContent = `${contribs.length} Recorded`;
    }
    if (upiRecentList) {
      if (!contribs.length) {
        upiRecentList.innerHTML =
          '<li class="feed-item" style="color:var(--text-muted); text-align:center; font-size:0.86rem;">No UPI contributions recorded yet. Submit the form above to appear here &amp; get your receipt!</li>';
      } else {
        upiRecentList.innerHTML = contribs
          .slice(0, 5)
          .map(
            (u) => `
              <li class="feed-item">
                <div class="feed-item-top">
                  <strong>${escapeHtml(u.name)} <span style="font-weight:600; color:var(--text-muted);">(${escapeHtml(u.city)})</span></strong>
                  <span class="badge-gold">&#8377;${Number(u.amount).toLocaleString()}</span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-top:0.25rem;">
                  <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(u.causeLabel)} &bull; ${escapeHtml(u.receiptNo || '')}</span>
                  <button type="button" class="pill-action js-view-receipt" data-receipt-id="${escapeHtml(u.id)}">View Receipt</button>
                </div>
              </li>
            `
          )
          .join('');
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

    const receiptModal = document.getElementById('receipt-modal');
    const receiptCloseBtn = document.getElementById('receipt-close-btn');
    const downloadReceiptBtn = document.getElementById('download-receipt-btn');
    const whatsappReceiptBtn = document.getElementById('whatsapp-receipt-btn');
    let activeReceipt = null;

    function openReceiptModal(receipt) {
      if (!receiptModal || !receipt) return;
      activeReceipt = receipt;

      const rNo = document.getElementById('receipt-no');
      const rName = document.getElementById('receipt-name');
      const rCity = document.getElementById('receipt-city');
      const rAmt = document.getElementById('receipt-amount');
      const rCause = document.getElementById('receipt-cause');
      const rDate = document.getElementById('receipt-date');
      const rRef = document.getElementById('receipt-ref');

      if (rNo) rNo.textContent = receipt.receiptNo || 'EKU-2026-0001';
      if (rName) rName.textContent = receipt.name || '-';
      if (rCity) rCity.textContent = receipt.city || '-';
      if (rAmt) rAmt.textContent = `₹${Number(receipt.amount || 0).toLocaleString()}`;
      if (rCause) rCause.textContent = receipt.causeLabel || 'Ek Umeed Community Fund';
      if (rDate) rDate.textContent = receipt.date || '-';
      if (rRef) rRef.textContent = receipt.refNote ? `UTR ${receipt.refNote}` : 'Direct UPI (aryansharma309242-2@oksbi)';

      if (whatsappReceiptBtn) {
        const waMessage =
          `*Ek Umeed — Official Support Receipt*\n` +
          `Receipt No: ${receipt.receiptNo}\n` +
          `Contributor: ${receipt.name} (${receipt.city})\n` +
          `Amount: ₹${Number(receipt.amount).toLocaleString()}\n` +
          `Cause: ${receipt.causeLabel}\n` +
          `Date: ${receipt.date}\n\n` +
          `Thank you for supporting Ek Umeed! "Small Contributions, Bigger Smiles." — Aryan Sharma & Chanderpal Singh (District Poonch, J&K)`;
        const digits = String(receipt.phone || '').replace(/\D/g, '');
        if (digits.length === 10) {
          whatsappReceiptBtn.href = `https://wa.me/91${digits}?text=${encodeURIComponent(waMessage)}`;
        } else if (digits.length >= 11) {
          whatsappReceiptBtn.href = `https://wa.me/${digits}?text=${encodeURIComponent(waMessage)}`;
        } else {
          whatsappReceiptBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(waMessage)}`;
        }
      }

      receiptModal.hidden = false;
      receiptModal.classList.add('is-open');
      if (receiptCloseBtn) receiptCloseBtn.focus();
    }

    function closeReceiptModal() {
      if (!receiptModal) return;
      receiptModal.classList.remove('is-open');
      receiptModal.hidden = true;
    }

    function downloadReceiptPng(receipt) {
      if (!receipt) return;
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cream backdrop
      ctx.fillStyle = '#FCF9F2';
      ctx.fillRect(0, 0, 960, 600);

      // Emerald border
      ctx.strokeStyle = '#154734';
      ctx.lineWidth = 10;
      ctx.strokeRect(20, 20, 920, 560);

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
      ctx.fillText('SUPPORT RECEIPT', 905, 80);
      ctx.fillStyle = '#F3B939';
      ctx.font = 'bold 22px "Segoe UI", sans-serif';
      ctx.fillText(receipt.receiptNo || 'EKU-2026-0001', 905, 114);

      // Body details
      ctx.textAlign = 'left';
      ctx.fillStyle = '#10241A';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText('Thank You for Supporting Ek Umeed!', 55, 206);

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DFD5BE';
      ctx.lineWidth = 2;
      ctx.fillRect(55, 232, 850, 235);
      ctx.strokeRect(55, 232, 850, 235);

      const rows = [
        ['Contributor Name:', `${receipt.name} (${receipt.city})`],
        ['Amount Contributed:', `₹ ${Number(receipt.amount || 0).toLocaleString()}`],
        ['Cause Supported:', receipt.causeLabel || 'Ek Umeed Community Fund'],
        ['Date & Time:', receipt.date || '-'],
        ['UPI Reference:', receipt.refNote ? `UTR ${receipt.refNote}` : 'aryansharma309242-2@oksbi']
      ];

      rows.forEach((pair, idx) => {
        const y = 274 + idx * 42;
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
      ctx.fillText('Acknowledged by Co-Founders Aryan Sharma & Chanderpal Singh  •  District Poonch, J&K to the World', 55, 515);
      ctx.font = '14px "Segoe UI", sans-serif';
      ctx.fillText('Community Support Acknowledgement (Non-80G)  •  https://ek-umeed.onrender.com', 55, 544);

      const link = document.createElement('a');
      link.download = `Ek-Umeed-Receipt-${receipt.receiptNo || 'Support'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Receipt PNG downloaded!');
    }

    if (receiptCloseBtn) receiptCloseBtn.addEventListener('click', closeReceiptModal);
    if (receiptModal) {
      receiptModal.addEventListener('click', (e) => {
        if (e.target === receiptModal) closeReceiptModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && receiptModal.classList.contains('is-open')) closeReceiptModal();
      });
    }
    if (downloadReceiptBtn) {
      downloadReceiptBtn.addEventListener('click', () => downloadReceiptPng(activeReceipt));
    }

    const myContribBoxEl = document.getElementById('my-contrib-box');
    if (myContribBoxEl) {
      myContribBoxEl.addEventListener('click', (e) => {
        if (!e.target.closest('.js-open-my-receipt')) return;
        try {
          const rawMine = window.localStorage.getItem('ek_umeed_last_contrib');
          if (rawMine) openReceiptModal(JSON.parse(rawMine));
        } catch (err) {}
      });
    }

    const upiRecentListEl = document.getElementById('upi-recent-list');
    if (upiRecentListEl) {
      upiRecentListEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.js-view-receipt');
        if (!btn) return;
        const id = Number(btn.getAttribute('data-receipt-id'));
        const contribs = Store.getState().upiContributions || [];
        const found = contribs.find((c) => Number(c.id) === id);
        if (found) openReceiptModal(found);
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
        const phoneEl = document.getElementById('upi-contrib-phone');

        if (errEl) errEl.textContent = '';
        if (okEl) okEl.textContent = '';

        const nameVal = nameEl ? nameEl.value.trim() : '';
        const cityVal = cityEl ? cityEl.value.trim() : '';
        const amtVal = amtEl ? Number(amtEl.value) : 0;
        const causeVal = causeEl ? causeEl.value : 'Ek Umeed Community Fund';
        const refVal = refEl ? refEl.value.trim() : '';
        const phoneVal = phoneEl ? phoneEl.value.trim() : '';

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

        const submitBtn = upiRecordForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
          const res = await Store.addContribution({
            name: nameVal,
            city: cityVal,
            phone: phoneVal,
            amount: Math.floor(amtVal),
            causeLabel: causeVal,
            refNote: refVal
          });
          upiRecordForm.reset();
          if (res && res.receipt) {
            try {
              window.localStorage.setItem('ek_umeed_last_contrib', JSON.stringify(res.receipt));
            } catch (err) {}
          }
          renderActivePage();
          if (okEl) {
            okEl.textContent = `Submitted (${res.receipt ? res.receipt.receiptNo : ''})! Pending GPay/SBI verification — your Official Receipt unlocks automatically once approved.`;
          }
          showToast('Submitted for payment verification!');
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
     9. Payment Verifier Portal (verify.html)
     ------------------------------------------------------------------------ */
  const verifierForm = document.getElementById('verifier-login-form');
  if (verifierForm && Store) {
    const verifierPinInput = document.getElementById('verifier-pin-input');
    const verifierErr = document.getElementById('verifier-error');
    const verifierWrap = document.getElementById('verifier-queue-wrap');
    const verifierList = document.getElementById('verifier-list');
    const verifierBadge = document.getElementById('verifier-pending-badge');
    const verifierRefreshBtn = document.getElementById('verifier-refresh-btn');
    let activeVerifyPin = '';

    function renderPendingQueue(pending) {
      if (verifierWrap) verifierWrap.hidden = false;
      if (verifierBadge) verifierBadge.textContent = `${pending.length} Pending`;
      if (!verifierList) return;

      if (!pending.length) {
        verifierList.innerHTML =
          '<div class="card" style="text-align:center; padding:2rem;"><h3>All caught up!</h3><p style="margin:0;">No pending UPI claims waiting for verification right now.</p></div>';
        return;
      }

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
                <strong>Cause:</strong> ${escapeHtml(p.causeLabel)} &bull; <strong>Submitted:</strong> ${escapeHtml(p.date)}
                ${p.phone ? `<br /><strong>WhatsApp:</strong> ${escapeHtml(p.phone)}` : ''}
              </p>
              <div class="card-footer" style="padding-top:0.75rem;">
                <button type="button" class="btn btn-primary btn-sm js-verify-decision" data-id="${escapeHtml(p.id)}" data-action="approve">&#10003; Approve Payment</button>
                <button type="button" class="btn btn-outline btn-sm js-verify-decision" data-id="${escapeHtml(p.id)}" data-action="reject" style="border-color:#9B2226; color:#9B2226;">&#10005; Reject</button>
              </div>
            </article>
          `
        )
        .join('');
    }

    async function loadPending() {
      if (!activeVerifyPin) return;
      if (verifierErr) verifierErr.textContent = '';
      try {
        const res = await Store.getPendingContributions(activeVerifyPin);
        renderPendingQueue(res.pending || []);
      } catch (err) {
        if (verifierWrap) verifierWrap.hidden = true;
        if (verifierErr) verifierErr.textContent = err.message || 'Invalid Verifier PIN.';
      }
    }

    verifierForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      activeVerifyPin = verifierPinInput ? verifierPinInput.value.trim() : '';
      if (!activeVerifyPin) {
        if (verifierErr) verifierErr.textContent = 'Please enter your Verifier PIN.';
        return;
      }
      await loadPending();
    });

    if (verifierRefreshBtn) {
      verifierRefreshBtn.addEventListener('click', loadPending);
    }

    if (verifierList) {
      verifierList.addEventListener('click', async (e) => {
        const btn = e.target.closest('.js-verify-decision');
        if (!btn) return;
        const id = Number(btn.getAttribute('data-id'));
        const action = btn.getAttribute('data-action');
        btn.disabled = true;
        try {
          const res = await Store.decideContribution(id, action, activeVerifyPin);
          renderPendingQueue(res.pending || []);
          showToast(action === 'approve' ? 'Payment verified & Official Receipt unlocked!' : 'Claim rejected.');
        } catch (err) {
          showToast(err.message || 'Action failed.');
          btn.disabled = false;
        }
      });
    }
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
            showToast(`Your contribution (${lastMine.receiptNo}) is now Verified!`);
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
