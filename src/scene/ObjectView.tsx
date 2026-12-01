import { memo } from 'react';
import type { SceneObject } from '../model/schema';
import { AudienceView, ListenerView } from './objects/Audience';
import { ArrayView, SpeakerView } from './objects/Speakers';
import { FohView, PlatformView, RigPointView, StageboxView, StandView, TrussView } from './objects/Basic';

export const ObjectView = memo(function ObjectView({ o, selected }: { o: SceneObject; selected: boolean }) {
  if (!o.visible) return null;
  switch (o.kind) {
    case 'speaker':
      return <SpeakerView o={o} selected={selected} />;
    case 'array':
      return <ArrayView o={o} selected={selected} />;
    case 'platform':
      return <PlatformView o={o} selected={selected} />;
    case 'foh':
      return <FohView o={o} selected={selected} />;
    case 'stagebox':
      return <StageboxView o={o} selected={selected} />;
    case 'rigpoint':
      return <RigPointView o={o} selected={selected} />;
    case 'stand':
      return <StandView o={o} selected={selected} />;
    case 'truss':
      return <TrussView o={o} selected={selected} />;
    case 'audience':
      return <AudienceView o={o} selected={selected} />;
    case 'listener':
      return <ListenerView o={o} selected={selected} />;
    default:
      return null;
  }
});
