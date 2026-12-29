import {extra,files} from './labelModels';
import {analyzeAudio} from './audio';
import {makeAcousticProfile} from './acousticMatch';
import {measureRadarClips,type RadarClip} from './radarClip';
import {prepareSemanticWindows,type AudioWindow} from './semanticAudio';
import {assessSemantic} from './clapClient';
export async function analyzeVibeFile(file:File,options:{useAI:boolean;hooks?:boolean;progress:(message:string)=>void;signal?:AbortSignal}){
 const {useAI,hooks,progress,signal}=options;
 if(signal?.aborted)throw new Error('Analysis stopped.');
 let clips:RadarClip[]=[],windows:AudioWindow[]=[];
 progress('Decoding and measuring acoustic features locally…');
 const report=await analyzeAudio(file,buffer=>{if(hooks)clips=measureRadarClips(buffer);if(useAI)windows=prepareSemanticWindows(buffer,clips.map(c=>c.start));});
 const profile=makeAcousticProfile(report);
 if(!profile.active)throw new Error('Use an audible file of at least 10 seconds.');
 if(signal?.aborted)throw new Error('Analysis stopped.');
 let warning:string|undefined;
 if(useAI&&files.size){progress('Comparing locally with '+[...files.keys()].join(' + '));profile.localV1=await extra(windows,signal)}
 if(useAI)try{profile.semantic=await assessSemantic(windows,progress,signal);}catch(e){if(signal?.aborted)throw e;warning='CLAP unavailable: '+(e instanceof Error?e.message:String(e))+(profile.localV1?'. Local models retained.':'. Technical profile only.');}
 return {profile,clips,warning};
}
