// Saving and sharing a file, after ../../../platform.js. An artifact's frame blocks page-started downloads,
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
  const canShare = () => {
    try { return !!navigator.share && !!navigator.canShare?.({ files: [new File([], 'card.png', { type: 'image/png' })] }); } catch { return false; }
  };
  // Resolves to false when sharing is not possible here, so the caller can save instead.
  async function share(filename, blob) {
    try {
      await navigator.share({ title: 'ShiftSight', files: [new File([blob], filename, { type: 'image/png' })] });
      return true;
    } catch (error) { return error.name === 'AbortError'; }
  }
  return { file, share, canShare };
})();
