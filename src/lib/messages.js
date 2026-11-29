// Plain-language messages for the people using the app. Raw database /
// network errors are never shown on screen — they're translated here.

export function friendlyError(err, action = 'load') {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const msg = String(err?.message || err || '').toLowerCase();
  const network = offline || /fetch|network|timed out|timeout|failed to/.test(msg);

  const verbs = {
    load: "Couldn't load",
    save: "Couldn't save",
    delete: "Couldn't delete",
    update: "Couldn't update",
  };
  const verb = verbs[action] || "Something went wrong";

  if (network) return `${verb} — check your internet connection and try again.`;
  return `${verb} right now. Please try again.`;
}
