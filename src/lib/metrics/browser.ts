import Cookies from 'js-cookie';
import type { BrowserEvent } from './events.js';

/** The same choice that lets Google Analytics run. */
const allowed = () => {
 try {
  return JSON.parse(Cookies.get('cookie_consent_level') ?? '{}').tracking === true;
 } catch {
  return false;
 }
};

let waiting: BrowserEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let route = 'none';

const send = () => {
 clearTimeout(timer);
 timer = undefined;
 if (!waiting.length) return;
 const body = new Blob([JSON.stringify(waiting)], { type: 'application/json' });
 waiting = [];
 navigator.sendBeacon('/pulse', body);
};

const add = (event: BrowserEvent) => {
 // 40 is the most /pulse takes at once.
 if (!allowed() || waiting.length >= 40) return;
 waiting.push(event);
 timer ??= setTimeout(send, 5000);
};

// lg, where the server rail and the feature list stand next to the page.
const device = () => (matchMedia('(min-width: 1024px)').matches ? 'desktop' : 'phone');

/** Counts what was measured on the page that is being left. */
let leave = () => {};

export const reportView = (id: string | null, feature?: string) => {
 leave();
 route = id ?? 'none';
 add({ t: 'view', route, device: device(), feature });
};

let errors = 0;
export const reportError = (kind: 'error' | 'rejection') => {
 // An error in a loop would otherwise count hundreds of times for one visitor.
 if (errors++ < 10) add({ t: 'jserror', route, kind });
};

type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean };
type Interaction = PerformanceEntry & { interactionId?: number };

/**
 * Measures how the page that was opened loads, and how fast it and every later page react. Later
 * pages load inside the same document, where the browser measures no loading.
 */
export const startReporting = () => {
 const vital = (name: 'LCP' | 'INP' | 'FCP' | 'TTFB' | 'CLS', value: number) =>
  add({
   t: 'vital',
   name,
   route,
   device: device(),
   value: name === 'CLS' ? value : Math.min(Math.round(value), 60_000)
  });

 const ours = (text: string | undefined) => !!text?.includes(location.origin);
 // Scripts of browser extensions and of other sites fail here too; those are not counted.
 addEventListener('error', (e) => ours(e.filename) && reportError('error'));
 addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof Error && ours(e.reason.stack)) reportError('rejection');
 });

 let lcp: number | undefined;
 let inp = 0;
 // Layout shifts less than 1 s apart, over at most 5 s, count together. The worst group counts.
 let cls = 0;
 let group = { value: 0, first: 0, last: -Infinity };

 const watching: [PerformanceObserver, (entries: PerformanceEntry[]) => void][] = [];
 const watch = (type: string, take: (entries: PerformanceEntry[]) => void, options = {}) => {
  if (!PerformanceObserver.supportedEntryTypes.includes(type)) return false;
  const observer = new PerformanceObserver((list) => take(list.getEntries()));
  observer.observe({ type, buffered: true, ...options });
  watching.push([observer, take]);
  return true;
 };

 // A tab opened in the background paints when it is first shown, which says nothing about speed.
 if (document.visibilityState === 'visible') {
  watch('paint', (entries) => {
   const first = entries.find((e) => e.name === 'first-contentful-paint');
   if (first) vital('FCP', first.startTime);
  });
  watch('largest-contentful-paint', (entries) => (lcp = entries.at(-1)?.startTime ?? lcp));
 }
 const shifts = watch('layout-shift', (entries) => {
  for (const e of entries as Shift[]) {
   if (e.hadRecentInput) continue;
   if (e.startTime - group.last >= 1000 || e.startTime - group.first >= 5000)
    group = { value: 0, first: e.startTime, last: e.startTime };
   group.value += e.value;
   group.last = e.startTime;
   cls = Math.max(cls, group.value);
  }
 });
 // ponytail: the slowest interaction, which is INP below 50 interactions. Use the web-vitals
 // package if visits get longer. 16 ms is the shortest duration a browser reports.
 watch(
  'event',
  (entries) => {
   for (const e of entries as Interaction[]) if (e.interactionId) inp = Math.max(inp, e.duration);
  },
  { durationThreshold: 16 }
 );

 const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
 if (navigation?.responseStart) vital('TTFB', navigation.responseStart);

 let loading = true;
 let reacted = false;
 const finish = () => {
  // Entries that still wait for their callback.
  for (const [observer, take] of watching) take(observer.takeRecords());
  if (inp && !reacted) {
   reacted = true;
   vital('INP', inp);
  }
  if (!loading) return;
  loading = false;
  if (lcp !== undefined) vital('LCP', lcp);
  if (shifts) vital('CLS', Math.round(cls * 1000) / 1000);
 };
 leave = () => {
  finish();
  inp = 0;
  reacted = false;
 };

 // Leaving the tab is the last moment a page can report anything.
 addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  finish();
  send();
 });
};
