export interface KeyboardShortcut {
 description: string;
 /** Without an action the entry only lists a key another component handles itself. */
 action?: () => void;
}

export interface KeyboardShortcuts {
 [key: string]: KeyboardShortcut;
}

const normalizeKey = (event: KeyboardEvent): string => {
 const parts: string[] = [];

 if (event.ctrlKey || event.metaKey) parts.push('mod');
 if (event.altKey) parts.push('alt');
 if (event.shiftKey && event.key.length > 1) parts.push('shift');

 const key = event.key.toLowerCase();
 if (key !== 'control' && key !== 'alt' && key !== 'shift' && key !== 'meta') {
  parts.push(key);
 }

 return parts.join('+');
};

/** Keys are 'mod+k' for a chord and 'g d' for a sequence: g, then d within a second. */
export const createKeyboardHandler = () => {
 let previous = '';
 let sequenceTimeout: ReturnType<typeof setTimeout> | null = null;

 return (event: KeyboardEvent, shortcuts: KeyboardShortcuts): boolean => {
  const target = event.target as HTMLElement;
  const isInputField =
   ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;

  if (isInputField && !event.ctrlKey && !event.metaKey) return false;
  // An open dialog keeps its keys.
  if (document.querySelector('[aria-modal="true"]')) return false;
  // Shift on its own starts '?': it must not end a sequence.
  if (event.key === 'Shift') return false;

  const key = normalizeKey(event);
  const sequence = previous ? `${previous} ${key}` : '';
  const match = [sequence, key].find((k) => k && shortcuts[k]?.action);

  if (sequenceTimeout) clearTimeout(sequenceTimeout);
  previous = match || key.includes('+') ? '' : key;
  if (previous) sequenceTimeout = setTimeout(() => (previous = ''), 1000);

  if (!match) return false;
  event.preventDefault();
  shortcuts[match].action?.();
  return true;
 };
};

export const handleKeyboardShortcut = createKeyboardHandler();

const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);

/** The keys of one chord as shown to the user: 'mod+k' is Ctrl and K (⌘ and K on a Mac). */
export const formatShortcut = (shortcut: string): string[] =>
 shortcut.split('+').map((part, i, parts) => {
  if (part === 'mod') return isMac() ? '⌘' : 'Ctrl';
  if (part === 'alt') return isMac() ? '⌥' : 'Alt';
  if (part === 'shift') return '⇧';
  if (part === 'escape') return 'Esc';
  return parts.length > 1 ? part.toUpperCase() : part;
 });
