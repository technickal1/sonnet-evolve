// Key event to action mapping (pure). Review focus 1: TV remote OK quirks.
export function mapKey(key, keyCode) {
  switch (key) {
    case 'ArrowLeft': return 'left';
    case 'ArrowRight': return 'right';
    case 'ArrowUp': return 'up';
    case 'ArrowDown': return 'down';
    case 'Enter': case ' ': case 'Select': case 'DPadCenter': return 'ok';
    case 'Escape': case 'Backspace': case 'GoBack': case 'BrowserBack': return 'back';
    case 'a': case 'A': return 'left';
    case 'd': case 'D': return 'right';
    case 'w': case 'W': return 'up';
    case 's': case 'S': return 'down';
    case 'm': case 'M': return 'mute';
    default: break;
  }
  if (keyCode === 13 || keyCode === 23 || keyCode === 32) return 'ok';
  if (keyCode === 27 || keyCode === 8 || keyCode === 4) return 'back';
  if (keyCode === 37) return 'left';
  if (keyCode === 39) return 'right';
  if (keyCode === 38) return 'up';
  if (keyCode === 40) return 'down';
  return null;
}
// True when the press is a new edge: not an auto-repeat, and (for OK) not within minGapMs of the last OK.
export function createEdgeFilter(minGapMs = 150) {
  let lastOk = -1e9;
  return function (action, isRepeat, nowMs) {
    if (isRepeat) return false;
    if (action === 'ok') {
      if (nowMs - lastOk < minGapMs) return false;
      lastOk = nowMs;
    }
    return true;
  };
}
