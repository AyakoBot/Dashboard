// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/chat/mentions.check.ts
import assert from 'node:assert/strict';
import { parseMentions } from './mentions.js';

const kinds = (text: string) => parseMentions(text).map((s) => s.kind);

assert.deepEqual(parseMentions('plain text'), [{ kind: 'text', text: 'plain text' }]);
assert.deepEqual(parseMentions(''), []);
assert.deepEqual(parseMentions('logs to <#1443640806874419332>, staff <@&761254580381024317>.'), [
 { kind: 'text', text: 'logs to ' },
 { kind: 'channel', id: '1443640806874419332', raw: '<#1443640806874419332>' },
 { kind: 'text', text: ', staff ' },
 { kind: 'role', id: '761254580381024317', raw: '<@&761254580381024317>' },
 { kind: 'text', text: '.' }
]);
assert.deepEqual(parseMentions('<@318453143476371456><@!318453143476371456>'), [
 { kind: 'user', id: '318453143476371456', raw: '<@318453143476371456>' },
 { kind: 'user', id: '318453143476371456', raw: '<@!318453143476371456>' }
]);
assert.deepEqual(parseMentions('<s:ticketing:1764262853799>'), [
 { kind: 'setting', setting: 'ticketing', row: '1764262853799', raw: '<s:ticketing:1764262853799>' }
]);
assert.deepEqual(parseMentions('<s:Economy>'), [
 { kind: 'setting', setting: 'economy', row: undefined, raw: '<s:Economy>' }
]);
assert.deepEqual(parseMentions('<:R_:1328351244036735066><a:spin:1328351244036735066>'), [
 { kind: 'emoji', animated: false, name: 'R_', id: '1328351244036735066', raw: '<:R_:1328351244036735066>' },
 { kind: 'emoji', animated: true, name: 'spin', id: '1328351244036735066', raw: '<a:spin:1328351244036735066>' }
]);
// Anything that is not exactly a mention stays text, markup included.
assert.deepEqual(kinds('<#123> <@&abc> <s:> <s:a b> <script>x</script> <s:a:b:c>'), ['text']);
assert.deepEqual(kinds('a <#1443640806874419332'), ['text']);
assert.deepEqual(kinds('<:x:1328351244036735066> <b:ab:1328351244036735066> <:ab:12>'), ['text']);

console.log('mentions ok');
