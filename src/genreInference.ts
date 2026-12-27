/** Multi-genre estimates; model scores are relative text/audio similarities, not calibrated probabilities. */
export type GenreCandidate = {label:string; votes:number; excerpts:number};
export type MusicTags = {
  genre:string; style:string; mood:string; candidates:GenreCandidate[];
  model?:string; confidence?:'tentative'|'consistent'; stage?:'family'|'styles'|'complete'; note?:string;
};
export type Prediction = {label:string; score:number};
export type Predictor = (samples:Float32Array, labels:string[], options:{hypothesis_template:string})=>Promise<Prediction[]>;
const MODEL='CLAP (local audio–text model)';
const families=['Electronic dance music','Ambient / experimental electronic music','Hip hop','Rock','Pop','Jazz','Classical','Soul / R&B','Reggae','Country / folk','Latin','Metal','Other music'];
const danceFamilies=['techno','trance','house','hard dance','drum and bass','breakbeat','dubstep','garage','electro','ambient','disco','dance pop','experimental electronic'];
const danceStyles:Record<string,string[]> = {
  techno:['acid techno','peak-time techno','driving techno','cinematic techno','hard techno','melodic techno','hypnotic techno','industrial techno','raw techno','dark techno','minimal techno','psy-techno','Schranz','hardgroove','cosmic techno'],
  trance:['hard trance','tech trance','acid trance','cinematic trance','progressive trance','uplifting trance','psytrance','vocal trance','neo rave'],
  house:['deep house','progressive house','tech house','acid house','afro house','organic house','melodic house','hard house'],
  'hard dance':['neo rave','hard bounce','hard techno','hard trance','hardstyle','hard house','hardcore','Schranz'],
  'drum and bass':['liquid drum and bass','neurofunk','jungle','jump-up drum and bass'],
  breakbeat:['progressive breaks','nu skool breaks','electro breaks','breaks','breakcore'],
  dubstep:['deep dubstep','melodic dubstep','brostep','bass music'],
  garage:['UK garage','speed garage','bassline','2-step'],
  electro:['electro','electro house','electroclash','EBM'],
  ambient:['dark ambient','drone ambient','ambient techno','cinematic ambient','downtempo'],
  disco:['disco','nu-disco','Italo disco','funky house'],
  'dance pop':['synthpop','dance pop','synthwave','eurodance'],
  'experimental electronic':['IDM','glitch','industrial','noise','leftfield','ambient techno'],
};
const generalStyles:Record<string,string[]> = {
  'Hip hop':['boom bap','trap','cloud rap','instrumental hip hop','conscious hip hop','pop rap','gangsta rap'],
  Rock:['alternative rock','indie rock','classic rock','progressive rock','punk rock','hard rock','post-rock','psychedelic rock','shoegaze'],
  Pop:['pop rock','indie pop','dance pop','synthpop','electropop','art pop','ballad'],
  Jazz:['bebop','smooth jazz','modal jazz','jazz fusion','free jazz','swing','contemporary jazz'],
  Classical:['baroque','romantic classical','contemporary classical','orchestral','neo-classical','cinematic score','chamber music'],
  'Soul / R&B':['soul','neo soul','funk','contemporary R&B','disco','gospel'],
  Reggae:['roots reggae','dub','dancehall','ska','rocksteady'],
  'Country / folk':['country','folk','bluegrass','americana','singer-songwriter','acoustic folk'],
  Latin:['salsa','bachata','reggaeton','bossa nova','samba','Latin pop','cumbia'],
  Metal:['heavy metal','death metal','black metal','nu metal','metalcore','progressive metal','doom metal','industrial metal'],
};
const moodLabels=['energetic','euphoric','dark','dreamy','calm','melancholic','tense','uplifting'];
const uniq=(values:string[])=>[...new Set(values)];
function isElectronic(label:string){return label===families[0]||label===families[1];}
export function rankPredictions(rows:readonly Prediction[][],labels:readonly string[]){
  const allowed=new Set(labels);
  const totals=new Map<string,number>(),votes=new Map<string,number>();
  let excerpts=0;
  for(const row of rows){
    const valid=row.filter(r=>allowed.has(r.label)&&Number.isFinite(r.score)&&r.score>0).sort((a,b)=>b.score-a.score);
    if(!valid.length)continue;
    excerpts++;
    votes.set(valid[0].label,(votes.get(valid[0].label)??0)+1);
    for(const {label,score} of valid)totals.set(label,(totals.get(label)??0)+score);
  }
  return labels.filter(label=>totals.has(label)).map(label=>({label,score:(totals.get(label)??0)/Math.max(1,excerpts),votes:votes.get(label)??0,excerpts})).sort((a,b)=>b.score-a.score);
}
type Ranked=ReturnType<typeof rankPredictions>;
export function styleSummary(ranked:Ranked, max=3): {style:string;confidence:'tentative'|'consistent';candidates:GenreCandidate[]} {
  const relevant=ranked.filter(r=>r.label!=='Other music'&&r.label!=='other style');
  const first=relevant[0], second=relevant[1];
  if(!first || ranked[0]?.label==='Other music' || ranked[0]?.label==='other style')return {style:'Unclear',confidence:'tentative',candidates:[]};
  const consistent=(!second||first.score>=1.35*second.score)&&first.votes>=Math.floor(first.excerpts/2)+1;
  // A crossover can win different excerpts. Keep those winners and competitive alternatives.
  const selected=relevant.filter((r,i)=>i===0||r.votes>0||r.score>=first.score*0.65).slice(0,max);
  return {style:selected.map(r=>r.label).join(' / '),confidence:consistent&&selected.length===1?'consistent':'tentative',candidates:relevant.slice(0,5).map(({label,votes,excerpts})=>({label,votes,excerpts}))};
}
export function getStyleLabels(familyRanking:Ranked,danceRanking:Ranked):string[]{
  const strongest=familyRanking[0]?.score??0;
  const plausible=familyRanking.filter((r,i)=>i===0||r.votes>0||r.score>=strongest*0.7).slice(0,2);
  if(plausible.some(r=>isElectronic(r.label))){
    const first=danceRanking[0];
    const likely=danceRanking.filter((r,i)=>i===0||r.votes>0||(first&&r.score>=first.score*0.65)).slice(0,2).map(r=>r.label);
    // Compare techno and trance together when the track resembles either.
    // These tags are actual model candidates, never inferred solely from BPM.
    const clubs=likely.some(s=>s==='techno'||s==='trance'||s==='hard dance');
    if(clubs)return uniq([...danceStyles.techno,...danceStyles.trance,...(likely.includes('hard dance')?danceStyles['hard dance']:[]),'techno','trance','other style']);
    return uniq([...likely,...likely.flatMap(s=>danceStyles[s]??[]),'other style']);
  }
  return uniq([...plausible.flatMap(r=>generalStyles[r.label]??[]),'other style']);
}
export async function inferGenres(excerpts:Float32Array[], predict:Predictor, progress:(message:string)=>void, partial:(tags:MusicTags)=>void):Promise<MusicTags>{
  if(!excerpts.length)return {genre:'Unclear',style:'Unclear',mood:'Not analysed',candidates:[],model:MODEL,stage:'complete',note:'No active audio excerpts.'};
  async function compare(labels:string[],name:string, template='A music track in the genre of {}.'){
    const rows:Prediction[][]=[];
    for(const [i,samples] of excerpts.entries()){
      progress(name+' · excerpt '+(i+1)+'/'+excerpts.length);
      rows.push(await predict(samples,labels,{hypothesis_template:template}));
    }
    return rankPredictions(rows,labels);
  }
  const familyRanking=await compare(families,'Identifying main genres');
  const broad=styleSummary(familyRanking,2);
  let result:MusicTags={genre:broad.style,style:'Unclear',mood:'Not analysed yet',candidates:[],model:MODEL,stage:'family',confidence:broad.confidence};
  partial(result);
  let danceRanking:Ranked=[];
  if(familyRanking.slice(0,2).some(r=>isElectronic(r.label))){
    danceRanking=await compare(danceFamilies,'Comparing electronic genres');
    const electronic=styleSummary(danceRanking,3);
    result={...result,style:electronic.style,candidates:electronic.candidates,confidence:electronic.confidence};
    partial(result);
  }
  const labels=getStyleLabels(familyRanking,danceRanking);
  if(labels.length>1){
    const ranked=await compare(labels,'Comparing subgenres');
    const fine=styleSummary(ranked);
    if(fine.style!=='Unclear')result={...result,...fine,stage:'styles'};
  }
  partial(result);
  // Mood is optional; do not throw away genre results if this additional pass fails.
  const mood=styleSummary(await compare(moodLabels,'Identifying mood','A music track with a {} mood.'),2).style;
  return {...result,mood,stage:'complete'};
}
