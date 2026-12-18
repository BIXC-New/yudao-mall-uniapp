import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createModalQueue,
  registerModalHost,
  showThemedModal,
} from '../sheep/helper/themed-modal.mjs';

test('only the current page presents the dialog and fallback preserves native call', () => {
  let page = { $page: { id: 1 } };
  globalThis.getCurrentPages = () => [page];
  let fallback;
  globalThis.uni = {
    showModal: (arg) => {
      fallback = arg;
    },
  };
  const received = [];
  const remove = registerModalHost(1, (o) => received.push(o.title));
  showThemedModal({ title: 'Page A' });
  page = { $page: { id: 2 } };
  showThemedModal({ title: 'Page B' });
  assert.deepEqual(received, ['Page A']);
  assert.equal(fallback.title, 'Page B');
  remove();
  page = { $page: { id: 1 } };
  showThemedModal({ title: 'No longer mounted' });
  assert.equal(fallback.title, 'No longer mounted');
});

test('queue preserves confirm/cancel callback semantics and cancels queued work on unmount', () => {
  const callbacks = [],
    shows = [];
  const queue = createModalQueue((options) => shows.push(options?.title || null));
  const task = (title) => ({
    title,
    success: ({ confirm, cancel }) => callbacks.push([title, confirm, cancel]),
    fail: () => callbacks.push([title, 'closed']),
    complete: () => callbacks.push([title, 'complete']),
  });
  queue.enqueue(task('A'));
  queue.enqueue(task('B'));
  queue.finish(false);
  queue.finish(true);
  queue.finish(true);
  queue.enqueue(task('C'));
  queue.enqueue(task('D'));
  queue.abandon();
  assert.deepEqual(shows, ['A', null, 'B', null, 'C', null]);
  assert.deepEqual(callbacks, [
    ['A', false, true],
    ['A', 'complete'],
    ['B', true, false],
    ['B', 'complete'],
    ['C', 'closed'],
    ['C', 'complete'],
    ['D', 'closed'],
    ['D', 'complete'],
  ]);
});

test('browser fallback chooses a unique visible host and refuses hidden or ambiguous hosts', () => {
  globalThis.getCurrentPages = () => [{ $page: { id: 7 } }];
  let routed = [];
  globalThis.uni = { showModal: () => routed.push('native fallback') };
  let firstVisible = true;
  let secondVisible = false;
  const first = registerModalHost(
    11,
    () => routed.push('first'),
    () => firstVisible,
  );
  const second = registerModalHost(
    12,
    () => routed.push('second'),
    () => secondVisible,
  );
  showThemedModal({ title: 'A' });
  secondVisible = true;
  showThemedModal({ title: 'B' });
  firstVisible = false;
  showThemedModal({ title: 'C' });
  assert.deepEqual(routed, ['first', 'native fallback', 'second']);
  first();
  second();
});
