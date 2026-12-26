// The car data. It is large, so the page does not wait for it: a new player sees the first screen from data/first.js
// and it comes in behind that; somebody with a save needs it at once. The build and the tests read the list below.
(root => {
  const Shift = root.Shift = root.Shift || {};
  const KEY = 'shiftsight-proto-v2';
  const files = [
    'data/cars.js',
    'data/catalog.js',
    'data/photos.js',
    'data/maker.js',
    'data/engine.js',
    'data/know.js',
    'data/img/index.js'
  ];
  // A lost connection: try again, slower each time.
  const one = (file, wait = 1000) => new Promise(done => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = done;
    script.onerror = () => { script.remove(); setTimeout(() => one(file, Math.min(wait * 2, 15000)).then(done), wait); };
    document.head.append(script);
  });
  let coming = null;
  Shift.data = { KEY, files, load: () => coming ||= Promise.all(files.map(file => one(file))).then(() => {}) };
  try { if (root.localStorage?.getItem(KEY)) Shift.data.load(); } catch { /* no saves here: a new player every time */ }
})(typeof window === 'undefined' ? globalThis : window);
