import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

let env: RulesTestEnvironment;

const OWNER = { uid: 'owner', email: 'eier@petors.no' };
const EDITOR = { uid: 'ed', email: 'tekniker@petors.no' };
const VIEWER = { uid: 'vi', email: 'kunde@firma.no' };
const STRANGER = { uid: 'xx', email: 'fremmed@x.no' };

const ctx = (u: { uid: string; email: string }, verified = true) => env.authenticatedContext(u.uid, { email: u.email, email_verified: verified }).firestore();

const base = () => ({
  id: 'p1',
  name: 'Festival',
  location: '',
  updatedAt: '2026-01-01T00:00:00.000Z',
  updatedBy: OWNER.email,
  ownerId: OWNER.uid,
  ownerEmail: OWNER.email,
  editors: [EDITOR.email],
  viewers: [VIEWER.email],
  rev: 1,
  json: '{}',
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-concertpro',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'projects/p1'), base()));
});

describe('create', () => {
  it('owner can create own project with rev 1', async () => {
    await assertSucceeds(setDoc(doc(ctx(OWNER), 'projects/p2'), { ...base(), id: 'p2', editors: [], viewers: [] }));
  });
  it('cannot create for someone else, with wrong rev, or unverified', async () => {
    await assertFails(setDoc(doc(ctx(STRANGER), 'projects/p3'), { ...base(), id: 'p3' }));
    await assertFails(setDoc(doc(ctx(OWNER), 'projects/p4'), { ...base(), id: 'p4', rev: 5 }));
    await assertFails(setDoc(doc(ctx(OWNER, false), 'projects/p5'), { ...base(), id: 'p5' }));
    await assertFails(setDoc(doc(ctx(OWNER), 'projects/p6'), { ...base(), id: 'p6', extra: true }));
  });
});

describe('read', () => {
  it('owner, editor and viewer can read; others cannot', async () => {
    await assertSucceeds(getDoc(doc(ctx(OWNER), 'projects/p1')));
    await assertSucceeds(getDoc(doc(ctx(EDITOR), 'projects/p1')));
    await assertSucceeds(getDoc(doc(ctx(VIEWER), 'projects/p1')));
    await assertFails(getDoc(doc(ctx(STRANGER), 'projects/p1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'projects/p1')));
  });
  it('the three list queries used by the app are allowed', async () => {
    const col = (u: typeof OWNER) => collection(ctx(u), 'projects');
    await assertSucceeds(getDocs(query(col(OWNER), where('ownerId', '==', OWNER.uid))));
    await assertSucceeds(getDocs(query(col(EDITOR), where('editors', 'array-contains', EDITOR.email))));
    await assertSucceeds(getDocs(query(col(VIEWER), where('viewers', 'array-contains', VIEWER.email))));
    await assertFails(getDocs(col(STRANGER)));
  });
});

describe('update', () => {
  const save = (u: typeof OWNER, rev = 2) => updateDoc(doc(ctx(u), 'projects/p1'), { json: '{"x":1}', rev, updatedBy: u.email });
  it('owner and editor can save with rev + 1', async () => {
    await assertSucceeds(save(OWNER));
    await assertSucceeds(save(EDITOR, 3));
  });
  it('rejects stale or skipped revisions and forged updatedBy', async () => {
    await assertFails(save(EDITOR, 1));
    await assertFails(save(EDITOR, 3));
    await assertFails(updateDoc(doc(ctx(EDITOR), 'projects/p1'), { json: '{}', rev: 2, updatedBy: OWNER.email }));
  });
  it('viewers and strangers cannot save', async () => {
    await assertFails(save(VIEWER));
    await assertFails(save(STRANGER));
  });
  it('only the owner can change sharing, and not together with content', async () => {
    await assertSucceeds(updateDoc(doc(ctx(OWNER), 'projects/p1'), { editors: [], viewers: [STRANGER.email] }));
    await assertFails(updateDoc(doc(ctx(EDITOR), 'projects/p1'), { viewers: [STRANGER.email] }));
    await assertFails(updateDoc(doc(ctx(EDITOR), 'projects/p1'), { editors: [EDITOR.email, STRANGER.email], rev: 2, updatedBy: EDITOR.email }));
  });
  it('nobody can change the owner', async () => {
    await assertFails(updateDoc(doc(ctx(OWNER), 'projects/p1'), { ownerId: EDITOR.uid }));
    await assertFails(updateDoc(doc(ctx(EDITOR), 'projects/p1'), { ownerId: EDITOR.uid, rev: 2, updatedBy: EDITOR.email }));
  });
});

describe('delete', () => {
  it('only the owner can delete', async () => {
    await assertFails(deleteDoc(doc(ctx(EDITOR), 'projects/p1')));
    await assertSucceeds(deleteDoc(doc(ctx(OWNER), 'projects/p1')));
  });
});
