import { Composition, registerRoot } from 'remotion';
import { MotionReel, motionFormat, type ReelProps } from './composition';
import { DemoFirstReel, type DemoFirstProps } from './demo-first';

const defaultProps: ReelProps = { style: 'tiled', name: '', repo: '', color: '#f6d757', credits: '', beats: [], captions: [], frames: 30 };

const demoDefaults: DemoFirstProps = { name: '', repo: '', shots: [], captions: [] };
registerRoot(() => <>
  <Composition {...motionFormat} durationInFrames={30} component={MotionReel} defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.frames })}/>
  <Composition id="DemoFirst45" width={1080} height={1920} fps={30} durationInFrames={1350} component={DemoFirstReel} defaultProps={demoDefaults}/>
</>);
