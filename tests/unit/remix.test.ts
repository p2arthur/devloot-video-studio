import { expect, it } from 'vitest';
import { canRemix } from '../../server/remix';
import { inputHash } from '../../server/timeline';
import type { Project, ExportArtifact } from '../../shared/types';
const original={id:'p',repository:{commit:'commit',sections:[]},scenes:[],settings:{brand:'',music:{enabled:true,selection:'auto',volumeDb:-18,ducking:true}},voice:{key:'voice-key',duration:64},music:{hash:'old'},exports:[]} as unknown as Project;
const artifact={mode:'final',duration:64,inputHash:inputHash(original)} as ExportArtifact;
const manifest={mode:'final',voiceKey:'voice-key',settings:original.settings,music:{asset:original.music},output:{}};
it('allows a soundtrack or mix change while keeping the original video inputs',()=>{
 expect(canRemix({...original,music:{hash:'new'} as any},artifact,manifest)).toBe(true);
 expect(canRemix({...original,settings:{...original.settings,music:{enabled:true,volumeDb:-15,ducking:true}}},artifact,manifest)).toBe(true);
});
it('requires a full render for changed narration, pictures, captions, branding, or renderer fingerprint',()=>{
 for (const changed of [{voice:{...original.voice!,key:'new'}},{settings:{...original.settings,brand:'changed'}},{scenes:[{id:'new',sectionId:'none',narration:'new'}]},{visuals:{s:{file:'new'}}}]) expect(canRemix({...original,...changed} as Project,artifact,manifest)).toBe(false);
 expect(canRemix(original,{...artifact,inputHash:'old-renderer'},manifest)).toBe(false);
});
