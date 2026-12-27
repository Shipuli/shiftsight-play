// Saving and sharing a file. An artifact's frame blocks page-started downloads,
// so there the "downloads" capability is used when it is present.
window.Shift.save = (() => {
  const inArtifact = () => typeof window.claude?.use === 'function';
  async function file(filename, blob) {
    if (inArtifact()) {
      const downloads = await window.claude.use('downloads').catch(() => null);
      if (!downloads) return 'Downloads are unavailable in this view.';
      try {
        await downloads.save({ filename, data: blob });
        return filename + ' saved.';
      } catch (error) {
        if (error?.code === 'declined') return 'Download canceled.';
        if (error?.code === 'rate_limited') return 'Wait a moment, then try the download again.';
        return 'This file could not be saved here.';
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return 'Download started.';
  }
  const canShare = (name = 'card.png', type = 'image/png') => {
    try { return !!navigator.share && !!navigator.canShare?.({ files: [new File(['x'], name, { type })] }); } catch { return false; }
  };
  // Resolves to false when sharing is not possible here, so the caller can save instead.
  async function share(filename, blob) {
    try {
      await navigator.share({ title: 'Long Garage', files: [new File([blob], filename, { type: blob.type })] });
      return true;
    } catch (error) { return error.name === 'AbortError'; }
  }
  // The name inside the file is the game's first one and stays, so that files saved under it still open.
  // The whole of a player's progress as a file. Plain text, because phones share that everywhere.
  const pack = state => [`long-garage-progress-${new Date().toISOString().slice(0, 10)}.txt`,
    new Blob([JSON.stringify({ game: 'ShiftSight', state })], { type: 'text/plain' })];
  // What was packed, or null when it is anything else.
  function unpack(text) {
    try {
      const { game, state } = JSON.parse(text);
      const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
      if (game !== 'ShiftSight' || state?.v !== 2 || !plain(state.modes) || !plain(state.know) || !plain(state.mix) || !Array.isArray(state.log)) return null;
      for (const n of ['combo', 'bestCombo', 'seq', 'won', 'seenMenu', 'seenLibrary']) if (n in state) state[n] = Number(state[n]) || 0;
      state.name = String(state.name || '').slice(0, 24);
      const session = window.Shift.createSession(state);
      session.rank(); session.achievements(); session.mixups(); session.unfinished();
      return state;
    } catch { return null; }
  }
  return { file, share, canShare, inArtifact, pack, unpack };
})();
