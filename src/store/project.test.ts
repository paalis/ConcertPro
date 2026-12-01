import { beforeEach, describe, expect, it } from 'vitest';
import { useProject } from './project';
import { createObject, createProject, createSpeaker } from '../model/factories';
import { getBuiltinModel } from '../model/library';

const s = () => useProject.getState();

describe('project store', () => {
  beforeEach(() => s().load(createProject('outdoor', 'T')));

  it('undo/redo object addition', () => {
    const o = createObject('stand', 'Stativ');
    s().addObjects([o]);
    expect(s().project!.objects).toHaveLength(1);
    s().undo();
    expect(s().project!.objects).toHaveLength(0);
    s().redo();
    expect(s().project!.objects).toHaveLength(1);
  });

  it('a transient drag is a single undo step', () => {
    const o = createObject('stand', 'Stativ');
    s().addObjects([o]);
    s().beginTransient();
    for (let i = 1; i <= 10; i++) s().updateObject(o.id, (d) => void (d.position[0] = i));
    s().endTransient();
    expect(s().project!.objects[0]!.position[0]).toBe(10);
    s().undo();
    expect(s().project!.objects[0]!.position[0]).toBe(0);
  });

  it('duplicate and mirror copy', () => {
    const sp = createSpeaker(getBuiltinModel('gen-top-12')!, 'Topp L', [-5, 1, 0]);
    s().addObjects([sp]);
    s().mirror([sp.id], true);
    const objs = s().project!.objects;
    expect(objs).toHaveLength(2);
    expect(objs[1]!.name).toBe('Topp R');
    expect(objs[1]!.position[0]).toBe(5);
    expect(s().selection).toEqual([objs[1]!.id]);
    s().duplicate([sp.id]);
    expect(s().project!.objects).toHaveLength(3);
  });

  it('locked objects survive deletion', () => {
    const a = createObject('stand', 'A');
    const b = { ...createObject('stand', 'B'), locked: true };
    s().addObjects([a, b]);
    s().removeObjects([a.id, b.id]);
    expect(s().project!.objects.map((o) => o.name)).toEqual(['B']);
  });

  it('group / ungroup', () => {
    const a = createObject('stand', 'A');
    const b = createObject('stand', 'B');
    s().addObjects([a, b]);
    s().group([a.id, b.id], 'G');
    expect(new Set(s().project!.objects.map((o) => o.groupId)).size).toBe(1);
    s().ungroup([a.id]);
    expect(s().project!.objects.every((o) => o.groupId === null)).toBe(true);
    expect(s().project!.groups).toHaveLength(0);
  });
});

describe('read-only mode', () => {
  it('ignores edits, undo and redo', () => {
    s().load(createProject('outdoor', 'R'));
    s().addObjects([createObject('stand', 'A')]);
    s().setReadOnly(true);
    s().addObjects([createObject('stand', 'B')]);
    s().undo();
    expect(s().project!.objects.map((o) => o.name)).toEqual(['A']);
    s().replaceFromRemote({ ...s().project!, name: 'Remote' }, true);
    expect(s().project!.name).toBe('Remote');
    expect(s().readOnly).toBe(true);
  });
});
