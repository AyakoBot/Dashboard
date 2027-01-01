// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/utils/channels.check.ts
import assert from 'node:assert/strict';
import type { RChannel } from '@ayako/utility';
import { isThread, unknownChannel, withThreads } from './channels.js';

const list = [
 { id: '3', type: 11, name: 'joins', parent_id: '2' },
 { id: '1', type: 0, name: 'general', parent_id: '9' },
 { id: '4', type: 11, name: 'orphan', parent_id: '8' },
 { id: '2', type: 15, name: 'logs' },
 { id: '9', type: 4, name: 'Category' }
] as RChannel[];

assert.deepEqual(
 withThreads(list).map((c) => c.name),
 ['general', 'logs', 'Category', 'joins · logs', 'orphan']
);
assert.equal(list[0].name, 'joins', 'the list itself is left alone');
assert.deepEqual(
 [0, 5, 10, 11, 12, 15].filter((type) => isThread({ type })),
 [10, 11, 12]
);
assert.equal(unknownChannel('123456789012344821').name, 'Unknown channel (…4821)');
assert.equal(unknownChannel('123456789012344821', true).name, '…');
console.log('channels: ok');
