/**
 * The Components V2 tree of a saved design and the builder's operations on it. Pure and without
 * imports, so `node tree.check.mjs` runs it as it is.
 *
 * Node kinds, nesting rules and limits mirror the bot's builder
 * (packages/Service/src/Plugins/componentBuilder: Util/componentTree.ts, Util/addTarget.ts,
 * Util/applyNode.ts, Events/InteractionCreate/builderActions.ts). They give feedback while
 * editing and hold back a save or a send the API would refuse. Service validates on save and
 * has the last word.
 *
 * One kind goes beyond the bot's set: the File component. It shows a file uploaded with the
 * message, which only a message sent through the admin's own webhook can carry. A saved design
 * never holds one.
 */

/** Discord's component type numbers. */
export const T = {
 Row: 1,
 Button: 2,
 StringSelect: 3,
 UserSelect: 5,
 RoleSelect: 6,
 MentionableSelect: 7,
 ChannelSelect: 8,
 Section: 9,
 Text: 10,
 Thumbnail: 11,
 Gallery: 12,
 File: 13,
 Separator: 14,
 Container: 17
} as const;

export const style = { Primary: 1, Secondary: 2, Success: 3, Danger: 4, Link: 5 } as const;

export const limits = {
 components: 40,
 text: 4000,
 rowButtons: 5,
 sectionTexts: 3,
 galleryItems: 10,
 selectOptions: 25,
 customId: 100,
 buttonLabel: 80,
 buttonUrl: 512,
 mediaAlt: 1024,
 selectText: 100,
 selectPlaceholder: 150
} as const;

/** Custom IDs of buttons and selects that call nothing start with this. */
export const idPrefix = 'c-';

export type Emoji = { id?: string | null; name?: string | null; animated?: boolean };
export type Media = { media: { url: string }; description?: string | null; spoiler?: boolean };
export type TextNode = { type: 10; content: string };
export type SeparatorNode = { type: 14; divider?: boolean; spacing?: number };
export type ThumbnailNode = { type: 11 } & Media;
export type GalleryNode = { type: 12; items: Media[] };
/** Discord takes only an `attachment://name` reference here, never a link. */
export type FileNode = { type: 13; file: { url: string }; spoiler?: boolean };
export type ButtonNode = {
 type: 2;
 style: number;
 label?: string;
 emoji?: Emoji;
 custom_id?: string;
 url?: string;
 disabled?: boolean;
};
export type SelectOption = {
 label: string;
 value: string;
 description?: string;
 emoji?: Emoji;
 default?: boolean;
};
export type SelectNode = {
 type: 3 | 5 | 6 | 7 | 8;
 custom_id: string;
 placeholder?: string;
 min_values?: number;
 max_values?: number;
 disabled?: boolean;
 options?: SelectOption[];
};
export type RowNode = { type: 1; components: (ButtonNode | SelectNode)[] };
export type SectionNode = {
 type: 9;
 components: TextNode[];
 accessory: ButtonNode | ThumbnailNode;
};
export type ContainerChild =
 | RowNode
 | SectionNode
 | TextNode
 | GalleryNode
 | SeparatorNode
 | FileNode;
export type ContainerNode = {
 type: 17;
 components: ContainerChild[];
 accent_color?: number | null;
 spoiler?: boolean;
};
export type TopNode = ContainerChild | ContainerNode;
export type Node = TopNode | ButtonNode | SelectNode | ThumbnailNode;
export type Tree = TopNode[];

const selectTypes: number[] = [
 T.StringSelect,
 T.UserSelect,
 T.RoleSelect,
 T.MentionableSelect,
 T.ChannelSelect
];
const topTypes: number[] = [
 T.Row,
 T.Section,
 T.Text,
 T.Gallery,
 T.File,
 T.Separator,
 T.Container
];
const containerTypes = topTypes.filter((type) => type !== T.Container);

export const kindNames: Record<number, string> = {
 [T.Row]: 'Row',
 [T.Button]: 'Button',
 [T.StringSelect]: 'Select menu',
 [T.UserSelect]: 'User select',
 [T.RoleSelect]: 'Role select',
 [T.MentionableSelect]: 'Mentionable select',
 [T.ChannelSelect]: 'Channel select',
 [T.Section]: 'Section',
 [T.Text]: 'Text',
 [T.Thumbnail]: 'Thumbnail',
 [T.Gallery]: 'Media gallery',
 [T.File]: 'File',
 [T.Separator]: 'Separator',
 [T.Container]: 'Container'
};

export const isSelect = (node: Node): node is SelectNode => selectTypes.includes(node.type);

// ---- paths: "0.2.1" walks child indexes, a trailing "a" is a section's accessory

const parts = (path: string): string[] => (path ? path.split('.') : []);

export const parentPath = (path: string): string => parts(path).slice(0, -1).join('.');

export const isAccessory = (path: string): boolean => parts(path).at(-1) === 'a';

export const childrenOf = (node: Node): Node[] | null =>
 node.type === T.Row || node.type === T.Section || node.type === T.Container
  ? node.components
  : null;

export const getNode = (tree: Tree, path: string): Node | null => {
 let current: Node | null = null;
 let pool: Node[] = tree;

 for (const part of parts(path)) {
  if (part === 'a') {
   if (current?.type !== T.Section) return null;
   current = current.accessory;
   pool = [];
   continue;
  }
  if (!/^\d+$/.test(part)) return null;
  const next: Node | undefined = pool[Number(part)];
  if (!next) return null;
  current = next;
  pool = childrenOf(next) ?? [];
 }

 return current;
};

export type Entry = { path: string; node: Node; depth: number };

export const flatten = (tree: Tree): Entry[] => {
 const out: Entry[] = [];
 const walk = (node: Node, path: string, depth: number) => {
  out.push({ path, node, depth });
  childrenOf(node)?.forEach((child, index) => walk(child, `${path}.${index}`, depth + 1));
  if (node.type === T.Section) walk(node.accessory, `${path}.a`, depth + 1);
 };
 tree.forEach((node, index) => walk(node, String(index), 0));
 return out;
};

export const countComponents = (tree: Tree): number => flatten(tree).length;

export const countText = (tree: Tree): number =>
 flatten(tree).reduce(
  (total, entry) => total + (entry.node.type === T.Text ? entry.node.content.length : 0),
  0
 );

/** One line that tells a node apart from its siblings in the outline. */
export const summary = (node: Node): string => {
 switch (node.type) {
  case T.Text:
   return node.content.split('\n')[0].slice(0, 60);
  case T.Button:
   return node.label || node.emoji?.name || '';
  case T.Gallery:
   return node.items.length === 1 ? '1 image' : `${node.items.length} images`;
  case T.Row:
  case T.Section:
  case T.Container:
   return `${node.components.length} inside`;
  case T.Thumbnail:
   return node.media.url;
  case T.File:
   return attachmentName(node.file.url) ?? node.file.url;
  case T.Separator:
   return node.divider === false ? 'Spacing only' : 'Divider line';
  default:
   return node.placeholder ?? '';
 }
};

/** Every string of a node that members will read, where a placeholder may stand. */
export const textsOf = (node: Node): string[] => {
 switch (node.type) {
  case T.Text:
   return [node.content];
  case T.Button:
   return [node.label ?? '', node.url ?? ''];
  case T.Thumbnail:
   return [node.media.url, node.description ?? ''];
  case T.Gallery:
   return node.items.flatMap((item) => [item.media.url, item.description ?? '']);
  case T.Row:
  case T.Section:
  case T.Container:
  case T.Separator:
  case T.File:
   return [];
  default:
   return [
    node.placeholder ?? '',
    ...(node.options ?? []).flatMap((option) => [option.label, option.description ?? ''])
   ];
 }
};

// ---- helpers

const clone = <V>(value: V): V => JSON.parse(JSON.stringify(value)) as V;

const isObj = (value: unknown): value is Record<string, unknown> =>
 !!value && typeof value === 'object' && !Array.isArray(value);

const hasMedia = (value: unknown): value is { media: { url: string } } =>
 isObj(value) && isObj(value.media) && typeof value.media.url === 'string';

/** JSON with sorted keys: compares two trees whatever order their keys arrive in. */
export const canon = (value: unknown): string =>
 JSON.stringify(value, (_key, entry: unknown) =>
  isObj(entry)
   ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => (a < b ? -1 : 1)))
   : entry
 ) ?? 'null';

const customIds = (tree: Tree): string[] =>
 flatten(tree).flatMap(({ node }) =>
  'custom_id' in node && typeof node.custom_id === 'string' ? [node.custom_id] : []
 );

export const nextCustomId = (tree: Tree, base: 'button' | 'select'): string => {
 const taken = new Set(customIds(tree));
 let n = 1;
 while (taken.has(`${idPrefix}${base}-${n}`)) n += 1;
 return `${idPrefix}${base}-${n}`;
};

// ---- button bindings

/** One feature whose actions a button can call, as GET /guilds/{g}/bindings lists them. */
export type Binding = {
 setting: string;
 name: string;
 actions: { route: string; label: string; choices?: { label: string; value: string }[] }[];
};

/**
 * What a custom ID calls, in words, or null when no action claims it. A bound ID is `<route>` or
 * `<route>_<choice>`, read the way ButtonBindings.claims reads it.
 */
export const bindingOf = (bindings: Binding[], customId: string): string | null => {
 const [route, ...args] = customId.split('_');
 for (const system of bindings) {
  for (const action of system.actions) {
   if (action.route !== route) continue;
   if (!action.choices) return args.length ? null : `${system.name}: ${action.label}`;
   if (args.length !== 1 || !args[0]) return null;
   const choice = action.choices.find((candidate) => candidate.value === args[0]);
   return `${system.name}: ${action.label} (${choice?.label ?? args[0]})`;
  }
 }
 return null;
};

/** Every custom ID a button can be bound to, grouped by feature. */
export const bindingChoices = (
 bindings: Binding[]
): { group: string; options: { customId: string; label: string }[] }[] =>
 bindings.map((system) => ({
  group: system.name,
  options: system.actions.flatMap((action) =>
   action.choices
    ? action.choices
       // The bot drops choices whose value would break the `<route>_<choice>` split.
       .filter((choice) => choice.value && !choice.value.includes('_'))
       .map((choice) => ({
        customId: `${action.route}_${choice.value}`,
        label: `${action.label}: ${choice.label}`
       }))
    : [{ customId: action.route, label: action.label }]
  )
 }));

// ---- adding, removing, moving

export const addKinds = {
 text: 'Text',
 container: 'Container',
 sectionButton: 'Text with a button',
 sectionThumbnail: 'Text with a thumbnail',
 separator: 'Separator',
 gallery: 'Media gallery',
 file: 'File',
 button: 'Button',
 stringSelect: 'Select menu',
 userSelect: 'User select',
 roleSelect: 'Role select',
 channelSelect: 'Channel select',
 mentionableSelect: 'Mentionable select'
} as const;
export type AddKind = keyof typeof addKinds;

const rootKinds = Object.keys(addKinds) as AddKind[];
const rowKinds: AddKind[] = [
 'button',
 'stringSelect',
 'userSelect',
 'roleSelect',
 'channelSelect',
 'mentionableSelect'
];
/** Components a kind brings along; buttons and selects outside a row cost one more for the row. */
const costs: Partial<Record<AddKind, number>> = {
 container: 2,
 sectionButton: 3,
 sectionThumbnail: 3
};
const entitySelects = {
 userSelect: T.UserSelect,
 roleSelect: T.RoleSelect,
 channelSelect: T.ChannelSelect,
 mentionableSelect: T.MentionableSelect
} as const;

const makeButton = (tree: Tree, linksOnly = false): ButtonNode =>
 linksOnly
  ? { type: T.Button, style: style.Link, url: '', label: 'Button' }
  : {
     type: T.Button,
     style: style.Secondary,
     custom_id: nextCustomId(tree, 'button'),
     label: 'Button'
    };

const makeThumbnail = (): ThumbnailNode => ({ type: T.Thumbnail, media: { url: '' } });

const make = (tree: Tree, kind: AddKind, linksOnly = false): Node => {
 const text = (): TextNode => ({ type: T.Text, content: 'Text' });
 switch (kind) {
  case 'text':
   return text();
  case 'container':
   return { type: T.Container, components: [text()] };
  case 'sectionButton':
   return { type: T.Section, components: [text()], accessory: makeButton(tree, linksOnly) };
  case 'sectionThumbnail':
   return { type: T.Section, components: [text()], accessory: makeThumbnail() };
  case 'separator':
   return { type: T.Separator, divider: true, spacing: 1 };
  case 'gallery':
   return { type: T.Gallery, items: [{ media: { url: '' } }] };
  case 'file':
   return { type: T.File, file: { url: '' } };
  case 'button':
   return makeButton(tree, linksOnly);
  case 'stringSelect':
   return {
    type: T.StringSelect,
    custom_id: nextCustomId(tree, 'select'),
    options: [{ label: 'Option 1', value: 'option-1' }]
   };
  default:
   return { type: entitySelects[kind], custom_id: nextCustomId(tree, 'select') };
 }
};

/**
 * What may be added inside a parent; '' is the message itself. A File component is on offer only
 * `withFiles`, which is where the message goes out with uploaded files. `linksOnly` leaves out
 * the selects (see `Checks`).
 */
export const addableInside = (
 tree: Tree,
 parent: string,
 withFiles = false,
 linksOnly = false
): AddKind[] => {
 const holder = parent ? getNode(tree, parent) : null;
 let kinds: AddKind[] = [];
 if (!parent) kinds = rootKinds;
 else if (holder?.type === T.Container) kinds = rootKinds.filter((kind) => kind !== 'container');
 else if (holder?.type === T.Section) {
  kinds = holder.components.length < limits.sectionTexts ? ['text'] : [];
 } else if (holder?.type === T.Row) {
  const open =
   holder.components.length < limits.rowButtons &&
   holder.components.every((child) => child.type === T.Button);
  kinds = open ? ['button'] : [];
 }

 const room = limits.components - countComponents(tree);
 const wraps = holder?.type !== T.Row;
 return kinds.filter(
  (kind) =>
   (withFiles || kind !== 'file') &&
   (!linksOnly || kind === 'button' || !rowKinds.includes(kind)) &&
   (costs[kind] ?? 1) + (wraps && rowKinds.includes(kind) ? 1 : 0) <= room
 );
};

/** A place a new component can go, relative to the selected one: `parent` and `index` feed addNode. */
export type Placement = {
 where: 'inside' | 'after' | 'end';
 parent: string;
 index?: number;
 /** The component the place is named after; '' for the end of the message. */
 anchor: string;
};

/** The places on offer for a selection, the most specific first. The end is always one of them. */
export const placements = (tree: Tree, selected: string | null): Placement[] => {
 const end: Placement = { where: 'end', parent: '', anchor: '' };
 const node = selected ? getNode(tree, selected) : null;
 if (!selected || !node) return [end];

 const out: Placement[] = [];
 if (childrenOf(node) && addableInside(tree, selected).length) {
  out.push({ where: 'inside', parent: selected, anchor: selected });
 }

 // After an accessory means after its section; after a child of a full row or section means
 // after that row or section.
 let anchor = isAccessory(selected) ? parentPath(selected) : selected;
 const up = getNode(tree, parentPath(anchor));
 if (
  (up?.type === T.Row || up?.type === T.Section) &&
  !addableInside(tree, parentPath(anchor)).length
 ) {
  anchor = parentPath(anchor);
 }
 out.push({
  where: 'after',
  parent: parentPath(anchor),
  index: Number(parts(anchor).at(-1)) + 1,
  anchor
 });

 return [...out, end];
};

export type Result = { ok: true; tree: Tree; path: string } | { ok: false; message: string };

const no = (message: string) => ({ ok: false as const, message });

const whyNot = (tree: Tree, holder: Node | null): string => {
 if (countComponents(tree) >= limits.components) {
  return 'This message is full. Remove a component first.';
 }
 if (holder?.type === T.Row) return 'A row holds up to 5 buttons, or exactly one select menu.';
 if (holder?.type === T.Section) return 'A section holds up to 3 texts.';
 return 'That component cannot go there.';
};

/**
 * Adds a new component of a kind inside a parent, at an index or at its end. A button or select
 * outside a row gets its own row. The result's path is the new component.
 */
export const addNode = (
 source: Tree,
 parent: string,
 kind: AddKind,
 index?: number,
 withFiles = false,
 linksOnly = false
): Result => {
 const tree = clone(source);
 const holder = parent ? getNode(tree, parent) : null;
 const siblings: Node[] | null = parent ? (holder ? childrenOf(holder) : null) : tree;
 if (!siblings || !addableInside(tree, parent, withFiles, linksOnly).includes(kind)) {
  return no(whyNot(tree, holder));
 }

 const made = make(tree, kind, linksOnly);
 if (countText(tree) + countText([made] as Tree) > limits.text) {
  return no('This message is out of text space. All texts together hold 4000 characters.');
 }

 const wrap = holder?.type !== T.Row && rowKinds.includes(kind);
 const at = Math.min(index ?? siblings.length, siblings.length);
 siblings.splice(at, 0, wrap ? ({ type: T.Row, components: [made] } as RowNode) : made);

 const path = [parent, String(at), ...(wrap ? ['0'] : [])].filter(Boolean).join('.');
 return { ok: true, tree, path };
};

const locate = (tree: Tree, path: string): { siblings: Node[]; index: number } | null => {
 const last = parts(path).at(-1);
 if (!last || !/^\d+$/.test(last)) return null;

 const up = parentPath(path);
 const parent = up ? getNode(tree, up) : null;
 const siblings: Node[] | null = up ? (parent ? childrenOf(parent) : null) : tree;
 return siblings?.[Number(last)] ? { siblings, index: Number(last) } : null;
};

/** Removes a component. A parent left empty goes with it; an accessory can only be replaced. */
export const removeNode = (source: Tree, path: string): Result => {
 const tree = clone(source);
 let target = path;

 for (;;) {
  const located = locate(tree, target);
  if (!located) return no('That component cannot be removed.');

  const up = parentPath(target);
  const parent = up ? getNode(tree, up) : null;
  if (parent?.type === T.Section && parent.components.length <= 1) {
   return no('A section needs at least one text.');
  }

  located.siblings.splice(located.index, 1);
  if (!parent || located.siblings.length) return { ok: true, tree, path: '' };
  target = up;
 }
};

/** A select or a lone button moves together with the row that holds it. */
const moveUnit = (tree: Tree, path: string): string => {
 const up = parentPath(path);
 const parent = up ? getNode(tree, up) : null;
 return parent?.type === T.Row && parent.components.length === 1 ? up : path;
};

/** Moves a component one place among its siblings. The result's path is where it now sits. */
export const moveNode = (source: Tree, path: string, offset: -1 | 1): Result => {
 const tree = clone(source);
 const unit = moveUnit(tree, path);
 const located = locate(tree, unit);
 const target = located ? located.index + offset : -1;
 if (!located || target < 0 || target >= located.siblings.length) {
  return no('That component cannot move further.');
 }

 const [node] = located.siblings.splice(located.index, 1);
 located.siblings.splice(target, 0, node);

 const moved = [...parts(unit).slice(0, -1), String(target)].join('.');
 return { ok: true, tree, path: unit === path ? moved : `${moved}.0` };
};

/** Replaces a section's accessory with a fresh button or thumbnail. */
export const setAccessory = (
 source: Tree,
 sectionPath: string,
 kind: 'button' | 'thumbnail',
 linksOnly = false
): Result => {
 const tree = clone(source);
 const section = getNode(tree, sectionPath);
 if (section?.type !== T.Section) return no('Only a section has an accessory.');

 section.accessory = kind === 'button' ? makeButton(tree, linksOnly) : makeThumbnail();
 return { ok: true, tree, path: `${sectionPath}.a` };
};

/**
 * Sets a button's style in place. Switching to or from a link swaps the custom ID for a URL, as
 * the bot's style picker does.
 */
export const restyleButton = (tree: Tree, button: ButtonNode, next: number): void => {
 if (next === style.Link) {
  if (button.url === undefined) {
   delete button.custom_id;
   button.url = 'https://ayakobot.com/';
  }
 } else if (button.custom_id === undefined) {
  delete button.url;
  button.custom_id = nextCustomId(tree, 'button');
 }
 button.style = next;
};

// ---- checks

/**
 * `advice` marks what the API may well accept and the browser cannot settle. Everything else is
 * something the API refuses, and holds a save or a send back.
 */
export type Issue = { path: string; message: string; advice?: true };

export type Checks = {
 /** True when the whole value is one placeholder, which may stand for a media URL. */
 isPlaceholder: (value: string) => boolean;
 /** The actions buttons can call, or null while the Dashboard cannot ask for them. */
 bindings: Binding[] | null;
 /** The name of a placeholder the chosen feature cannot turn into an image, else null. */
 notMedia?: (value: string) => string | null;
 /**
  * The names of the files attached to the send. Without it no file can be referenced, which is
  * the case for every saved design and every target that goes through the bot.
  */
 files?: string[];
 /** Why no file can be referenced where `files` is missing. One sentence. */
 noFiles?: string;
 /** The message goes to Discord as typed: nothing turns an image placeholder into a picture. */
 raw?: boolean;
 /**
  * A person's own design: no bot answers its buttons or selects, so only link buttons are left,
  * and nothing fills in a placeholder.
  */
 linksOnly?: boolean;
};

/** How a component refers to a file that is uploaded with the message. */
export const attachmentPrefix = 'attachment://';

/** The file name an image value refers to, or null when it is a link or a placeholder. */
export const attachmentName = (url: string): string | null =>
 url.trim().startsWith(attachmentPrefix) ? url.trim().slice(attachmentPrefix.length) : null;

const isHttp = (value: string): boolean => {
 try {
  return ['http:', 'https:'].includes(new URL(value.trim()).protocol);
 } catch {
  return false;
 }
};

/**
 * Everything Service's validateTree would refuse, as far as the Dashboard can tell, one entry per
 * problem with the path of its component ('' for the whole message). `blockReason` turns the
 * findings into the reason a save or a send is held back.
 */
export const issues = (tree: Tree, checks: Checks): Issue[] => {
 const out: Issue[] = [];
 const seen = new Set<string>();

 const total = countComponents(tree);
 if (total > limits.components) {
  out.push({
   path: '',
   message: `This message holds ${total} components. The limit is ${limits.components}.`
  });
 }
 const text = countText(tree);
 if (text > limits.text) {
  out.push({
   path: '',
   message: `All texts together are ${text} characters long. The limit is ${limits.text}.`
  });
 }

 for (const { path, node } of flatten(tree)) {
  const add = (message: string) => {
   out.push({ path, message });
  };
  const noFiles = checks.noFiles ?? 'A saved message cannot carry files.';

  const checkId = (value: unknown, bindable: boolean) => {
   if (typeof value !== 'string' || !value || value.length > limits.customId) {
    add(`A custom ID is 1 to ${limits.customId} characters long.`);
    return;
   }
   if (!value.startsWith(idPrefix)) {
    if (!bindable) add(`The custom ID of a select must start with ${idPrefix}.`);
    else if (checks.bindings && !bindingOf(checks.bindings, value)) {
     add(`This custom ID does not start with ${idPrefix} and no bot action uses it.`);
    }
   }
   if (seen.has(value)) add('This custom ID is used twice in this message.');
   seen.add(value);
  };

  const checkMedia = (item: Media) => {
   const url = item.media.url.trim();
   const file = attachmentName(url);
   if (file !== null) {
    if (!checks.files) add(`${noFiles} Use a link to the image.`);
    else if (!checks.files.includes(file)) {
     add(file ? `No attached file is called ${file}.` : 'Choose one of the attached files.');
    }
   } else if (checks.raw && checks.isPlaceholder(url)) {
    add('Your own webhook gets the message as typed, so a placeholder cannot stand for an image.');
   } else if (!checks.isPlaceholder(url) && !isHttp(url)) {
    add(
     checks.files
      ? 'An image needs a link that starts with http:// or https://, or an attached file.'
      : `An image needs a link that starts with http:// or https://${checks.linksOnly ? '.' : ', or a single placeholder.'}`
    );
   }
   // Advice: which feature a design is for is the admin's guess, and the API does not know it.
   const notMedia = checks.notMedia?.(url);
   if (notMedia) {
    out.push({
     path,
     message: `The chosen feature cannot turn {{${notMedia}}} into an image.`,
     advice: true
    });
   }
   if ((item.description?.length ?? 0) > limits.mediaAlt) {
    add(`An alt text is longer than ${limits.mediaAlt} characters.`);
   }
  };

  switch (node.type) {
   case T.Text:
    if (!node.content.trim()) add('A text cannot be empty.');
    if (node.content.length > limits.text) {
     add(`This text is longer than ${limits.text} characters.`);
    }
    break;
   case T.Separator:
    break;
   case T.Thumbnail:
    checkMedia(node);
    break;
   case T.Gallery:
    if (!node.items.length || node.items.length > limits.galleryItems) {
     add(`A gallery holds 1 to ${limits.galleryItems} images.`);
    }
    node.items.forEach(checkMedia);
    break;
   case T.File: {
    const file = attachmentName(node.file.url);
    if (!checks.files) add(`${noFiles} Remove this component.`);
    else if (file === null) add('A file component shows an attached file. Discord takes no link here.');
    else if (!checks.files.includes(file)) {
     add(file ? `No attached file is called ${file}.` : 'Choose one of the attached files.');
    }
    break;
   }
   case T.Button: {
    if (!(Object.values(style) as number[]).includes(node.style)) {
     add('This button style is not supported by the builder.');
     break;
    }
    if (!node.label) {
     if (!node.emoji) add('A button needs a label.');
    } else if (node.label.length > limits.buttonLabel) {
     add(`The label is longer than ${limits.buttonLabel} characters.`);
    }
    if (node.style === style.Link) {
     if (node.custom_id !== undefined) add('A link button cannot have a custom ID.');
     if (typeof node.url !== 'string' || node.url.length > limits.buttonUrl || !isHttp(node.url)) {
      add(
       `A link button needs a link that starts with http:// or https://, at most ${limits.buttonUrl} characters long.`
      );
     }
    } else if (checks.linksOnly) add('Your own messages can only have buttons with a link.');
    else {
     if (node.url !== undefined) add('Only a link button can have a link.');
     checkId(node.custom_id, true);
    }
    break;
   }
   case T.Row: {
    const count = node.components.length;
    if (!count) add('A row needs a button or a select menu.');
    else if (
     node.components.every((child) => child.type === T.Button)
      ? count > limits.rowButtons
      : count !== 1
    ) {
     add(`A row holds up to ${limits.rowButtons} buttons, or exactly one select menu.`);
    }
    break;
   }
   case T.Section:
    if (!node.components.length || node.components.length > limits.sectionTexts) {
     add(`A section holds 1 to ${limits.sectionTexts} texts.`);
    }
    break;
   case T.Container:
    if (!node.components.length) add('A container cannot be empty.');
    if (
     typeof node.accent_color === 'number' &&
     (node.accent_color < 0 || node.accent_color > 0xffffff)
    ) {
     add('The accent colour is not a colour.');
    }
    break;
   default: {
    if (checks.linksOnly) {
     add('Your own messages cannot have a select menu. Remove it.');
     break;
    }
    checkId(node.custom_id, false);
    if ((node.placeholder?.length ?? 0) > limits.selectPlaceholder) {
     add(`The placeholder is longer than ${limits.selectPlaceholder} characters.`);
    }
    const min = node.min_values ?? 1;
    const max = node.max_values ?? 1;
    const whole = Number.isInteger(min) && Number.isInteger(max);
    if (!whole || min < 0 || max < 1 || max > limits.selectOptions) {
     add(
      `The minimum is a whole number from 0, the maximum one from 1 to ${limits.selectOptions}.`
     );
    } else if (min > max) add('The minimum cannot be above the maximum.');

    if (node.type !== T.StringSelect) break;
    const options = node.options ?? [];
    if (!options.length || options.length > limits.selectOptions) {
     add(`A select menu holds 1 to ${limits.selectOptions} choices.`);
    } else if (whole && max > options.length) {
     add('The maximum cannot be above the number of choices.');
    }
    if (options.some((option) => !option.label || !option.value)) {
     add('Every choice needs a label and a value.');
    }
    if (
     options.some(
      (option) =>
       option.label.length > limits.selectText ||
       option.value.length > limits.selectText ||
       (option.description?.length ?? 0) > limits.selectText
     )
    ) {
     add(
      `Labels, values and descriptions of choices are at most ${limits.selectText} characters long.`
     );
    }
    if (new Set(options.map((option) => option.value)).size !== options.length) {
     add('Two choices share a value.');
    }
   }
  }
 }

 return out;
};

/**
 * Why a value is not a tree this builder can show and edit, or null when it is one. Stricter
 * than `issues`: a tree that passes can be rendered and edited without further type checks.
 */
export const shapeError = (value: unknown): string | null => {
 if (!Array.isArray(value)) return 'This is not a list of components.';

 const walk = (node: unknown, allowed: number[]): string | null => {
  if (!isObj(node) || typeof node.type !== 'number' || !(node.type in kindNames)) {
   return 'It holds a component this builder does not support.';
  }
  const name = kindNames[node.type].toLowerCase();
  if (!allowed.includes(node.type)) return `It holds a ${name} where none can sit.`;

  const kids = (list: unknown, types: number[]): string | null =>
   Array.isArray(list)
    ? (list.map((kid) => walk(kid, types)).find(Boolean) ?? null)
    : `A ${name} is missing its components.`;

  switch (node.type) {
   case T.Text:
    return typeof node.content === 'string' ? null : 'A text has no content.';
   case T.Separator:
    return null;
   case T.Thumbnail:
    return hasMedia(node) ? null : 'A thumbnail has no image.';
   case T.Gallery:
    return Array.isArray(node.items) && node.items.every(hasMedia)
     ? null
     : 'A media gallery has a broken image entry.';
   case T.File:
    return isObj(node.file) && typeof node.file.url === 'string' ? null : 'A file has no file.';
   case T.Button:
    return typeof node.style === 'number' ? null : 'A button has no style.';
   case T.Row:
    return kids(node.components, [T.Button, ...selectTypes]);
   case T.Section:
    return kids(node.components, [T.Text]) ?? walk(node.accessory, [T.Button, T.Thumbnail]);
   case T.Container:
    return kids(node.components, containerTypes);
   default:
    if (typeof node.custom_id !== 'string') return `A ${name} has no custom ID.`;
    if (node.type !== T.StringSelect) return null;
    return Array.isArray(node.options) &&
     node.options.every(
      (option) =>
       isObj(option) && typeof option.label === 'string' && typeof option.value === 'string'
     )
     ? null
     : 'A select menu has a broken choice.';
  }
 };

 return value.map((node) => walk(node, topTypes)).find(Boolean) ?? null;
};

// ---- JSON in and out

/**
 * The image the bot's builder stands in for a `{{placeholder}}` media URL while a design is a
 * live Discord message (Service Util/mediaPlaceholders.ts). Stored and exported designs hold the
 * placeholder itself, so a marker that arrives in pasted JSON is turned back.
 */
const markerImage = 'https://cdn.discordapp.com/embed/avatars/0.png';

const decodeMarker = (url: string): string => {
 try {
  const parsed = new URL(url);
  const name = parsed.searchParams.get('placeholder');
  return `${parsed.origin}${parsed.pathname}` === markerImage && name && /^\w+$/.test(name)
   ? `{{${name}}}`
   : url;
 } catch {
  return url;
 }
};

const decoded = (item: unknown): unknown =>
 hasMedia(item) ? { ...item, media: { ...item.media, url: decodeMarker(item.media.url) } } : item;

export type Imported = { ok: true; tree: Tree; dropped: number } | { ok: false; message: string };

/**
 * Reads pasted JSON the way the bot's import does (ioFlow.ts importSave): a components array, a
 * whole message, or one component. Component ids go, uploaded files and images are left out and
 * counted, and a custom ID that calls nothing gets the `c-` prefix. Without the list of bindings
 * a button's foreign ID is kept, since it may be bound.
 *
 * `keepFiles` is for a message that is sent with its files: File components and images that
 * refer to an uploaded file stay.
 */
export const importJson = (
 text: string,
 bindings: Binding[] | null,
 keepFiles = false
): Imported => {
 let parsed: unknown;
 try {
  parsed = JSON.parse(text);
 } catch {
  return no('That text is not valid JSON.');
 }

 let list: unknown[] | null = null;
 if (Array.isArray(parsed)) list = parsed;
 else if (isObj(parsed) && Array.isArray(parsed.components)) list = parsed.components;
 else if (isObj(parsed) && typeof parsed.type === 'number') list = [parsed];
 if (!list) {
  return no(
   isObj(parsed) && Array.isArray(parsed.embeds)
    ? 'That JSON is an embed message. Use the embed builder for it.'
    : 'That JSON holds no Components V2 components.'
  );
 }

 let dropped = 0;
 let blocked = false;
 const isUpload = (item: unknown) =>
  !keepFiles && hasMedia(item) && item.media.url.startsWith(attachmentPrefix);

 /** One node in, the kept node or nothing out. */
 const visit = (raw: unknown): unknown[] => {
  if (!isObj(raw)) return [raw];
  if (raw.type === T.File && !keepFiles) {
   dropped += 1;
   return [];
  }

  const node = decoded({ ...raw }) as Record<string, unknown>;
  delete node.id;

  if (Array.isArray(node.items)) {
   const kept = node.items.filter((item) => !isUpload(item));
   dropped += node.items.length - kept.length;
   if (!kept.length) return [];
   node.items = kept.map(decoded);
  }

  const id = node.custom_id;
  if (
   typeof id === 'string' &&
   !id.startsWith(idPrefix) &&
   (node.type !== T.Button || (bindings !== null && !bindingOf(bindings, id)))
  ) {
   node.custom_id = `${idPrefix}${id.slice(0, limits.customId - idPrefix.length)}`;
  }

  if (Array.isArray(node.components)) node.components = node.components.flatMap(visit);
  if (node.accessory !== undefined) {
   if (isUpload(node.accessory)) blocked = true;
   node.accessory = visit(node.accessory)[0];
  }
  return [node];
 };

 const tree = list.flatMap(visit);
 if (blocked) {
  return no(
   'This message uses an uploaded image as a thumbnail. Replace it with an image link, then paste it again.'
  );
 }

 const broken = shapeError(tree);
 return broken ? no(broken) : { ok: true, tree: tree as Tree, dropped };
};

/**
 * The JSON the bot's import accepts and its own export writes: the bare components array, with
 * placeholders in media URLs written as `{{name}}`. Compact, because the import window in
 * Discord takes 12000 characters.
 */
export const exportJson = (tree: Tree): string => JSON.stringify(tree);

/** The bot's import window: three fields of 4000 characters, joined. */
export const importWindow = 12000;

// ---- sending

/**
 * Why a message with these findings is held back, or null. `found` is what `issues` returned;
 * advice holds nothing back. The API checks again, this only spares a request it would refuse.
 */
export const blockReason = (found: Issue[], verb: 'saved' | 'sent'): string | null => {
 const hard = found.filter((issue) => !issue.advice);
 const places = new Set(hard.map((issue) => issue.path)).size;
 if (places > 1) {
  return `${places} places need attention before this can be ${verb}. They are marked in the list of components.`;
 }
 return hard[0]?.message ?? null;
};

/** Why this message cannot be sent as it is, or null. An empty one has nothing to send. */
export const sendBlock = (tree: Tree, found: Issue[]): string | null =>
 tree.length ? blockReason(found, 'sent') : 'This message has no components yet.';

/** A button that calls something, or a select. A webhook that no app owns cannot send those. */
export const isInteractive = (tree: Tree): boolean =>
 flatten(tree).some(({ node }) => 'custom_id' in node && !!node.custom_id);

/** The file names the components of a message refer to. */
export const fileRefs = (tree: Tree): string[] =>
 flatten(tree)
  .flatMap(({ node }) => {
   if (node.type === T.Gallery) return node.items.map((item) => item.media.url);
   if (node.type === T.Thumbnail) return [node.media.url];
   return node.type === T.File ? [node.file.url] : [];
  })
  .flatMap((url) => attachmentName(url) ?? []);
