/**
 * Turns the text of a text display into blocks and styled spans for the preview, so the preview
 * never renders user text as HTML. Pure and without imports: `node previewText.check.mjs`.
 *
 * Placeholders are found by the shared `splitPlaceholders`, passed in as `split`, and are kept
 * out of the markdown pass, so `{{user_name}}` is never read as italics.
 *
 * ponytail: headings, subtext, quotes, list items, bold, italic, underline, strikethrough and
 * inline code only. Links, mentions, custom emoji and code blocks show as typed. Upgrade path:
 * a real Discord markdown parser, if the preview has to be exact.
 */

export type Segment = { text: string; placeholder: string | null };

export type Span = {
 text: string;
 placeholder: boolean;
 bold?: boolean;
 italic?: boolean;
 underline?: boolean;
 strike?: boolean;
 code?: boolean;
};

export type Block = {
 kind: 'h1' | 'h2' | 'h3' | 'sub' | 'quote' | 'item' | 'line';
 spans: Span[];
};

type Marks = Omit<Span, 'text' | 'placeholder'>;

const prefixes: [RegExp, Block['kind']][] = [
 [/^### /, 'h3'],
 [/^## /, 'h2'],
 [/^# /, 'h1'],
 [/^-# /, 'sub'],
 [/^> /, 'quote'],
 [/^[-*] /, 'item']
];

const inline = /`([^`]+)`|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*(.+?)\*|(?<!\w)_(.+?)_(?!\w)/;
const markOf: (keyof Marks)[] = ['code', 'bold', 'underline', 'strike', 'italic', 'italic'];

// Private-use characters stand in for placeholders while the markdown pass runs.
const open = '';
const close = '';
const stand = new RegExp(`${open}(\\d+)${close}`);

const styled = (text: string, marks: Marks): Span[] => {
 const match = inline.exec(text);
 if (!match) return text ? [{ ...marks, text, placeholder: false }] : [];

 const group = match.slice(1).findIndex((part) => part !== undefined);
 const inner = match[group + 1];
 const mark = markOf[group];
 const before = text.slice(0, match.index);
 const after = text.slice(match.index + match[0].length);

 return [
  ...(before ? [{ ...marks, text: before, placeholder: false }] : []),
  ...(mark === 'code'
   ? [{ ...marks, code: true, text: inner, placeholder: false }]
   : styled(inner, { ...marks, [mark]: true })),
  ...styled(after, marks)
 ];
};

const lineSpans = (line: string, split: (text: string) => Segment[]): Span[] => {
 const tokens: string[] = [];
 const masked = split(line)
  .map((segment) => {
   if (segment.placeholder === null) return segment.text;
   tokens.push(segment.text || `{{${segment.placeholder}}}`);
   return `${open}${tokens.length - 1}${close}`;
  })
  .join('');

 return styled(masked, {}).flatMap((span) =>
  span.text
   .split(stand)
   // split() with one capture group alternates text and token index.
   .map((part, index) =>
    index % 2 ? { ...span, text: tokens[Number(part)], placeholder: true } : { ...span, text: part }
   )
   .filter((part) => part.text)
 );
};

export const previewBlocks = (text: string, split: (text: string) => Segment[]): Block[] =>
 text.split('\n').map((line) => {
  const found = prefixes.find(([pattern]) => pattern.test(line));
  return {
   kind: found ? found[1] : 'line',
   spans: lineSpans(found ? line.replace(found[0], '') : line, split)
  };
 });
