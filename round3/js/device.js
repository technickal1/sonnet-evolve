// Device and URL-parameter detection (browser only, tiny).
export function getDevice() {
  const params = new URLSearchParams(location.search);
  const ua = navigator.userAgent || '';
  const tvUA = /Android TV|GoogleTV|Chromecast|BRAVIA|AFT|SMART-TV/i.test(ua);
  const noTouch = (navigator.maxTouchPoints || 0) === 0;
  const coarse = matchMedia && matchMedia('(pointer: coarse)').matches;
  const wide = Math.max(screen.width || 0, innerWidth || 0) >= 1280;
  let tv = params.get('tv') === '1' || tvUA || (noTouch && wide && !coarse);
  if (params.get('tv') === '0') tv = false;
  let quality = tv ? 'low' : 'high';
  const q = params.get('q');
  if (q === 'low' || q === 'high') quality = q;
  return {
    tv, quality, params,
    touch: !noTouch,
    fps: params.get('fps') === '1',
    dev: params.get('dev') === '1',
    seed: params.has('seed') ? Number(params.get('seed')) : null,
    net: params.get('net') || 'peer',
    gov: params.get('gov') !== '0',
    view: params.get('view') || '',
  };
}
