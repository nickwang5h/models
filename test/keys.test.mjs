import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, keyAction, ownsKey } from '../public/keys.mjs';

test('keys answer, move between cards and open a random one', () => {
  assert.deepEqual(['2', 'D', 'ArrowLeft', 'ArrowRight', 'r', 'x'].map(keyAction), ['pick1', 'pick3', 'previous', 'next', 'random', null]);
});

test('a number answers the first question still open, and does nothing once all are answered', () => {
  const clicked = [];
  const option = (name) => ({click: () => clicked.push(name)});
  const open = {querySelectorAll: () => [option('a'), option('b'), option('c'), option('d')]};
  const links = {'.pn a[rel="next"]': option('next'), '[data-random]': option('random')};
  const page = (question) => ({querySelector: (selector) => (selector === '.q:not(.done):not([hidden])' ? question : links[selector] ?? null)});
  assert.equal(act('pick2', page(open)), true);
  assert.equal(act('pick0', page(null)), false);
  assert.equal(act('next', page(null)), true);
  assert.equal(act('previous', page(null)), false);   // the first card has no previous one
  assert.deepEqual(clicked, ['c', 'next']);
});

test('a key that belongs to the focused control is left to it', () => {
  const on = (selector, tagName = 'DIV') => ({tagName, closest: (list) => (selector && list.includes(selector) ? {} : null)});
  assert.equal(ownsKey({key: 'ArrowRight', target: on('[role="slider"]')}), true);    // a sim's handle: → moves it, not the card
  assert.equal(ownsKey({key: 'ArrowRight', target: on(null), defaultPrevented: true}), true);
  assert.equal(ownsKey({key: 'ArrowRight', target: on(null, 'BUTTON')}), false);      // anywhere else → is the next card
  assert.equal(ownsKey({key: 'b', target: on('[role="slider"]')}), false);            // letters still answer from a handle
  assert.equal(ownsKey({key: 'b', target: on(null, 'INPUT')}), true);
  assert.equal(ownsKey({key: 'r', target: {tagName: 'DIV', isContentEditable: true}}), true);
  assert.equal(ownsKey({key: 'r', target: on(null), metaKey: true}), true);           // ⌘R reloads
});
