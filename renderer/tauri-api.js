/* Tauri bridge — mirrors the old Electron preload `window.api` surface. */
(function () {
  const isTauri = Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);

  async function invoke(cmd, args) {
    if (!isTauri) throw new Error('Tauri API unavailable');
    const { invoke } = window.__TAURI__.core;
    return invoke(cmd, args || {});
  }

  function listen(event, callback) {
    if (!isTauri) return () => {};
    const { listen } = window.__TAURI__.event;
    let unlisten = null;
    listen(event, (e) => callback(e.payload)).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }

  window.api = {
    getSettings: () => invoke('get_settings'),
    getProviders: () => invoke('get_providers'),
    getCourses: () => invoke('get_courses'),
    getLastRun: () => invoke('get_last_run'),
    saveSettings: (settings) => invoke('save_settings', { settings }),
    scanCourses: (token) => invoke('scan_courses', { token }),
    testProvider: (ai, apiKey) => invoke('test_provider', { ai, apiKey }),
    completeOnboarding: (settings) => invoke('complete_onboarding', { settings }),
    runNow: () => invoke('run_now'),
    listDigests: (courseId) => invoke('list_digests', { courseId: courseId ?? null }),
    getDigest: (id) => invoke('get_digest', { id }),
    getPriorityFeed: (hours) => invoke('get_priority_feed', { hours }),
    getActions: () => invoke('get_actions'),
    getAttention: () => invoke('get_attention'),
    updateThreadAttention: (key, patch) => invoke('update_thread_attention', { key, patch }),
    toggleCompletedAction: (key, actionId) => invoke('toggle_completed_action', { key, actionId }),
    markFeedViewed: (keys) => invoke('mark_feed_viewed', { keys }),
    updateCourseRule: (courseId, rule) => invoke('update_course_rule', { courseId, rule }),
    updateNotificationPolicy: (policy) => invoke('update_notification_policy', { policy }),
    searchKnowledge: (query, options) => invoke('search_knowledge', { query, options }),
    askKnowledge: (query, options) => invoke('ask_knowledge', { query, options }),
    exportActionCalendar: (action, context) => invoke('export_action_calendar', { action, context }),
    ignoreThread: (thread) => invoke('ignore_thread', { thread }),
    restoreThread: (key) => invoke('restore_thread', { key }),
    appInfo: () => invoke('app_info'),
    prepareFeedback: (note) => invoke('prepare_feedback', { note }),
    uploadFeedback: (note) => invoke('upload_feedback', { note }),
    openFeedbackEmail: (payload) => invoke('open_feedback_email', payload || {}),
    getUpdateStatus: () => invoke('get_update_status'),
    checkForUpdates: () => invoke('check_for_updates'),
    installUpdate: () => invoke('install_update'),
    revealPath: (targetPath) => invoke('reveal_path', { targetPath }),
    reportRendererError: (payload) => invoke('report_renderer_error', { payload }),
    onProgress: (callback) => listen('progress', callback),
    onDigestsReady: (callback) => listen('digests-ready', callback),
    onUpdateStatus: (callback) => listen('update-status', callback),
    onAppError: (callback) => listen('app-error', callback),
  };
})();
