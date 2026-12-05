/**
 * Ek Umeed — Real-Time API Store
 * Fetches and updates live data directly from the SQLite backend (/api/*).
 * Zero pre-filled fake counts: only real user-submitted records are displayed.
 */

(function (global) {
  'use strict';

  const LOCAL_PREFS_KEY = 'ek_umeed_prefs_v1';

  let cachedState = {
    summary: {
      totalItems: 0,
      totalSupporters: 0,
      volunteerHours: 0,
      volunteerCount: 0,
      whatsappMembers: 37,
      upiRegisteredCount: 0,
      upiContributionsCount: 0,
      pendingContributionsCount: 0,
      studyAndHealthKits: 0,
      mealsAndTrees: 0
    },
    causes: [],
    volunteers: [],
    logs: [],
    storyActions: {},
    config: {
      upiId: 'aryansharma309242-2@oksbi',
      upiName: 'Aryan Sharma - Ek Umeed',
      whatsappGroupUrl: 'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2',
      whatsappMembers: 37
    },
    serverTime: ''
  };

  function getPrefs() {
    try {
      const raw = global.localStorage.getItem(LOCAL_PREFS_KEY);
      if (!raw) return { savedStories: [], actedStories: [] };
      const parsed = JSON.parse(raw);
      return {
        savedStories: Array.isArray(parsed.savedStories) ? parsed.savedStories : [],
        actedStories: Array.isArray(parsed.actedStories) ? parsed.actedStories : []
      };
    } catch (e) {
      return { savedStories: [], actedStories: [] };
    }
  }

  function savePrefs(prefs) {
    try {
      global.localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {
      // ignore storage failures
    }
  }

  async function apiRequest(url, options) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.error || 'Request failed');
    }
    if (body && body.state) {
      cachedState = body.state;
    }
    return body;
  }

  const EkUmeedStore = {
    async refresh() {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to fetch live community data.');
      cachedState = await res.json();
      return cachedState;
    },

    getState() {
      const prefs = getPrefs();
      return {
        ...cachedState,
        savedStories: prefs.savedStories,
        actedStories: prefs.actedStories
      };
    },

    async addPledge(payload) {
      const body = await apiRequest('/api/pledges', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return body.state;
    },

    async addCause(payload) {
      const body = await apiRequest('/api/causes', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return body;
    },

    async addVolunteer(payload) {
      const body = await apiRequest('/api/volunteers', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return body;
    },

    async addContribution(payload) {
      const body = await apiRequest('/api/contributions', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return body;
    },

    async getPendingContributions(verifyPin, month) {
      const body = await apiRequest('/api/admin/dashboard', {
        method: 'POST',
        body: JSON.stringify({ verifyPin, month: month || 'all' })
      });
      return body;
    },

    async decideContribution(id, action, verifyPin, month) {
      const body = await apiRequest('/api/contributions/decision', {
        method: 'POST',
        body: JSON.stringify({ id, action, verifyPin, month: month || 'all' })
      });
      return body;
    },

    async adminViewReceipt(id, verifyPin) {
      const body = await apiRequest('/api/receipt/admin-view', {
        method: 'POST',
        body: JSON.stringify({ id, verifyPin })
      });
      return body;
    },

    async getReceiptStatus(receiptNo) {
      const res = await fetch(`/api/receipt-status?no=${encodeURIComponent(receiptNo)}`, { cache: 'no-store' });
      if (!res.ok) return null;
      return res.json();
    },

    toggleSavedStory(storyId) {
      const prefs = getPrefs();
      const idx = prefs.savedStories.indexOf(storyId);
      let isSaved = false;
      if (idx === -1) {
        prefs.savedStories.push(storyId);
        isSaved = true;
      } else {
        prefs.savedStories.splice(idx, 1);
      }
      savePrefs(prefs);
      return isSaved;
    },

    async recordStoryAction(storyId, storyTitle) {
      const prefs = getPrefs();
      if (prefs.actedStories.includes(storyId)) {
        return { incremented: false, state: this.getState() };
      }
      await apiRequest('/api/stories/action', {
        method: 'POST',
        body: JSON.stringify({ storyId, storyTitle })
      });
      prefs.actedStories.push(storyId);
      savePrefs(prefs);
      return { incremented: true, state: this.getState() };
    },

    async resetAll() {
      await apiRequest('/api/reset', { method: 'POST', body: '{}' });
      savePrefs({ savedStories: [], actedStories: [] });
      return this.getState();
    },

    async saveConfig(payload) {
      const body = await apiRequest('/api/config', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return body.state;
    }
  };

  global.EkUmeedStore = EkUmeedStore;
})(window);
