import React, {useEffect, useRef, useState} from 'react';
import {Camera, CameraOff, Cpu, UploadCloud, ImagePlus, ScanLine, LoaderCircle, Snowflake, RefreshCw, X} from 'lucide-react';
import {DetectionResult} from '../types';
import {skinAnalysisService as service} from '../services/skinAnalysisService';

type Source = 'webcam' | 'esp32' | 'upload';
type CompletedScan = {frame: string; prediction: DetectionResult; at: number};
interface Props {
  isCamActive: boolean; isFrozen: boolean; onStartCam: () => void; onStopCam: () => void;
  onCapture: (image: string, result: DetectionResult) => boolean; onRefreshCase: () => void;
  currentDetection: DetectionResult; onUpdateDetection: (result: DetectionResult) => void;
  frozenImage?: string;
}
const INTERVAL_MS = 1500; // rest after each completed request; never queue live inference
const awaiting: DetectionResult = {disease:'None', confidence:0, findings:'Awaiting scan.'};
const primary = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold transition';
const secondary = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/80 hover:bg-slate-100 border border-slate-200 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold transition';

async function decode(url: string) {
  const img = new Image(); img.src = url; await img.decode();
  if (img.naturalWidth < 160 || img.naturalHeight < 160) throw Error('Image too small; use at least 160 × 160 pixels.');
  const frame = service.captureFrame(img);
  if (!frame) throw Error('Could not read image.');
  return frame;
}
async function espFrame(signal: AbortSignal) {
  const response = await fetch('/api/esp32/frame', {cache:'no-store', signal});
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw Error(data.error || 'ESP32 camera unavailable.');
  }
  const url = URL.createObjectURL(await response.blob());
  try { return await decode(url); } finally { URL.revokeObjectURL(url); }
}
function Frame({image, result}: {image: string; result?: DetectionResult}) {
  return <div className="relative w-fit max-w-full mx-auto">
    <img src={image} alt="Reference image used for inference" className="block max-h-[420px] max-w-full rounded-xl"/>
    {result?.box && <div className="absolute border-2 border-cyan-400 pointer-events-none rounded-sm" style={{left:result.box.x+'%',top:result.box.y+'%',width:result.box.width+'%',height:result.box.height+'%'}}>
      <span className="absolute left-0 bottom-full bg-slate-900/90 text-white text-[10px] font-semibold px-1.5 py-0.5 whitespace-nowrap rounded-t">{result.disease} · {Math.round(result.confidence*100)}%</span>
    </div>}
  </div>;
}
export function LiveCameraSection({isCamActive,isFrozen,onStartCam,onStopCam,onCapture,onRefreshCase,currentDetection,onUpdateDetection,frozenImage}: Props) {
  const [source,setSource] = useState<Source>('webcam');
  const [image,setImage] = useState('');
  const [fileName,setFileName] = useState('');
  const [completed,setCompleted] = useState<CompletedScan|null>(null);
  const [firstFrame,setFirstFrame] = useState('');
  const [status,setStatus] = useState('Choose a source to begin.');
  const [busy,setBusy] = useState(false);
  const [ready,setReady] = useState(false);
  const [dragging,setDragging] = useState(false);
  const [failed,setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream|null>(null);
  const session = useRef<AbortController|null>(null);
  const fileGeneration = useRef(0);
  const last = useRef<CompletedScan|null>(null);

  function cancelScan() { session.current?.abort(); session.current=null; setBusy(false); }
  function resetResult() {
    last.current=null; setCompleted(null); setFirstFrame(''); setFailed(false); onUpdateDetection(awaiting);
  }
  function clearUpload() { fileGeneration.current++; setImage(''); setFileName(''); if(input.current) input.current.value=''; }
  function chooseSource(next: Source) {
    if (next===source || isFrozen) return;
    cancelScan(); resetResult(); clearUpload(); setReady(false); setSource(next); onStopCam();
    setStatus(next==='upload'?'Drop or select a reference image.':'Press Start camera to begin automatic detection.');
  }
  function startCamera() {
    cancelScan(); resetResult(); setReady(false); setStatus('Connecting to camera…'); onStartCam();
  }
  function stopCamera() {
    cancelScan(); resetResult(); setReady(false); onStopCam(); setStatus('Camera stopped.');
  }

  // Acquire the webcam only while explicitly opened. Stop tracks on switch, freeze or unmount.
  useEffect(() => {
    if(source!=='webcam'||!isCamActive||isFrozen) return;
    let cancelled=false; let ownStream: MediaStream|null=null;
    async function open() {
      try {
        if(!navigator.mediaDevices?.getUserMedia) throw Error('Camera access requires localhost or HTTPS.');
        const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});
        if(cancelled) {s.getTracks().forEach(t=>t.stop()); return;}
        ownStream=s; stream.current=s;
        if(video.current) {video.current.srcObject=s; await video.current.play();}
        if(!cancelled) {setReady(true); setStatus('Camera ready. Automatic detection starting…');}
      } catch(e) {if(!cancelled) {setReady(false); setFailed(true); setStatus(e instanceof Error?`Webcam unavailable: ${e.message}`:'Webcam unavailable. Check permission.');}}
    }
    void open();
    return () => {cancelled=true; ownStream?.getTracks().forEach(t=>t.stop()); if(stream.current===ownStream) stream.current=null;};
  },[source,isCamActive,isFrozen]);

  // A completed prediction and its exact frame are committed together. Do not clear it while the next frame runs.
  async function analyseFrame(frame: string, controller: AbortController) {
    if(controller.signal.aborted) return;
    if(!last.current) setFirstFrame(frame);
    setStatus('Analysing reference image…');
    const prediction=await service.analyzeSkin(frame,controller.signal);
    if(controller.signal.aborted) return;
    const entry={frame,prediction,at:Date.now()};
    last.current=entry; setCompleted(entry); setFirstFrame(''); setFailed(false);
    onUpdateDetection(prediction); setStatus(prediction.findings||'Analysis complete.');
  }
  function reportError(error: unknown, controller: AbortController) {
    if(controller.signal.aborted) return;
    const message=error instanceof Error?error.message:'Scan failed.';
    setFailed(true); setStatus(message);
    // Keep the last completed frame/result explicitly labelled as previous, not as a new result.
    if(!last.current) {setFirstFrame('');onUpdateDetection({disease:'None',confidence:0,findings:message});}
  }

  // Start immediately when camera is ready, then sample repeatedly after each response.
  useEffect(() => {
    if(isFrozen||!isCamActive||source==='upload'||(source==='webcam'&&!ready)) return;
    const controller=new AbortController(); session.current=controller;
    let timer: ReturnType<typeof setTimeout>|undefined;
    async function tick() {
      if(controller.signal.aborted) return;
      setBusy(true);
      try {
        const frame=source==='esp32'?await espFrame(controller.signal):video.current&&stream.current?.getVideoTracks().some(t=>t.readyState==='live')?service.captureFrame(video.current):null;
        if(!frame) throw Error('Camera frame not ready. Retrying…');
        await analyseFrame(frame,controller);
      } catch(e) {reportError(e,controller);}
      finally {
        if(!controller.signal.aborted) {
          setBusy(false);
          timer=setTimeout(()=>void tick(),INTERVAL_MS);
        }
      }
    }
    void tick();
    return ()=>{controller.abort();clearTimeout(timer);if(session.current===controller)session.current=null;};
  },[source,isCamActive,isFrozen,ready]);

  // Cancel upload requests (and invalidated file reads) when leaving the component.
  useEffect(()=>()=>{session.current?.abort();fileGeneration.current++;},[]);

  async function selectFile(file?: File) {
    if(!file||isFrozen) return;
    cancelScan(); resetResult(); clearUpload();
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)) {setStatus('Choose a JPG, PNG or WebP image.');setFailed(true);return;}
    if(file.size>10_000_000) {setStatus('Choose an image smaller than 10 MB.');setFailed(true);return;}
    const generation=fileGeneration.current;
    const url=URL.createObjectURL(file);
    try {
      const frame=await decode(url);
      if(generation!==fileGeneration.current) return;
      setImage(frame);setFileName(file.name);setStatus('Image ready. Press Analyse image.');
    } catch(e) {if(generation===fileGeneration.current){setStatus(e instanceof Error?e.message:'Could not open image.');setFailed(true);}}
    finally {URL.revokeObjectURL(url);}
  }
  async function analyseUpload() {
    if(!image||isFrozen||busy) return;
    cancelScan();resetResult();
    const controller=new AbortController();session.current=controller;setBusy(true);
    try {await analyseFrame(image,controller);} catch(e){reportError(e,controller);}
    finally {if(!controller.signal.aborted){setBusy(false);if(session.current===controller)session.current=null;}}
  }
  function freeze() {
    const entry=last.current;
    if(!entry||isFrozen||entry.prediction.disease==='None')return;
    // The parent validates patient fields; failed validation must not stop live scanning.
    if(onCapture(entry.frame,entry.prediction)) {cancelScan();setReady(false);last.current=null;setCompleted(null);setFirstFrame('');clearUpload();setStatus('Case frozen.');}
  }
  function newCase() {
    cancelScan();resetResult();clearUpload();setReady(false);onStopCam();onRefreshCase();setStatus('Ready for next case.');
  }
  const active = isCamActive && source!=='upload' && !isFrozen;
  const displayedImage=isFrozen?frozenImage:completed?.frame||firstFrame;
  const displayedResult=isFrozen?currentDetection:completed?.prediction;
  const canFreeze=!isFrozen&&!!completed&&completed.prediction.disease!=='None';
  return <section className="glass-panel p-5 sm:p-6 space-y-4">
    <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-lg text-slate-900">Live Skin Screening</h3><p className="text-xs text-slate-600 mt-1">Reference images only · Roboflow cloud inference</p></div>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${active&&!failed?'bg-emerald-50 text-emerald-700':isFrozen?'bg-indigo-50 text-indigo-700':'bg-slate-100 text-slate-600'}`}><span className={`w-2 h-2 rounded-full ${active&&!failed?'bg-emerald-500 animate-pulse':'bg-slate-400'}`}/>{isFrozen?'FROZEN':active?(failed?(source==='webcam'&&!ready?'CAMERA ERROR':'RETRYING'):'AUTO SCAN'):'STANDBY'}</span>
    </div>
    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/60 border border-white p-1.5">
      {([{id:'webcam',label:'Webcam',Icon:Camera},{id:'esp32',label:'ESP32-CAM',Icon:Cpu},{id:'upload',label:'Upload photo',Icon:UploadCloud}] as const).map(({id,label,Icon})=><button key={id} type="button" disabled={isFrozen} aria-pressed={source===id} onClick={()=>chooseSource(id)} className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition disabled:opacity-60 ${source===id?'bg-indigo-600 text-white shadow-sm':'text-slate-600 hover:bg-white'}`}><Icon className="w-4 h-4 shrink-0"/>{label}</button>)}
    </div>
    {!isFrozen&&source==='upload'&&<>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Select a reference image" onChange={e=>void selectFile(e.target.files?.[0])}/>
      <div onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void selectFile(e.dataTransfer.files[0]);}} className={`rounded-2xl border-2 border-dashed transition ${dragging?'border-indigo-500 bg-indigo-100/90':'border-indigo-300/80 bg-white/55 hover:bg-white/80'}`}>
        {!image?<button type="button" onClick={()=>input.current?.click()} className="w-full flex flex-col items-center justify-center gap-3 px-5 py-10 text-center rounded-2xl focus-visible:outline-2 focus-visible:outline-indigo-500">
          <span className="p-4 rounded-2xl bg-indigo-100 text-indigo-600"><UploadCloud className="w-8 h-8"/></span><span className="font-bold text-slate-800">Drag & drop your skin reference image here</span><span className="text-sm text-slate-500">or <span className="font-semibold text-indigo-600">browse files</span> from your device</span><span className="text-xs text-slate-500">JPG, PNG, WebP · Max 10 MB</span>
        </button>:<div className="p-3 space-y-3"><div className="flex items-center gap-2"><ImagePlus className="w-5 h-5 text-indigo-600 shrink-0"/><span className="flex-1 truncate text-sm font-medium text-slate-700" title={fileName}>{fileName}</span><button type="button" onClick={()=>{cancelScan();resetResult();clearUpload();setStatus('Drop or select a reference image.');}} aria-label="Remove image" className="p-2 rounded-lg hover:bg-slate-100"><X className="w-4 h-4"/></button></div>
          {!displayedImage&&<Frame image={image}/>}<button type="button" className={secondary+' w-full'} onClick={()=>input.current?.click()}><ImagePlus className="w-4 h-4"/> Replace image</button></div>}
      </div>
    </>}
    {!isFrozen&&source!=='upload'&&<>
      <div className="flex flex-wrap items-center gap-2"><button className={primary} disabled={isCamActive} onClick={startCamera}><Camera className="w-4 h-4"/> Start camera</button><button className={secondary} disabled={!isCamActive} onClick={stopCamera}><CameraOff className="w-4 h-4"/> Stop camera</button><span className="text-xs text-slate-500">Automatic analysis; no extra button needed.</span></div>
      {source==='webcam'&&isCamActive?<div className="relative overflow-hidden rounded-2xl bg-slate-900"><video ref={video} autoPlay muted playsInline className="block w-full max-h-[420px] object-contain"/><span className="absolute top-3 left-3 rounded-full bg-slate-900/75 text-white px-2.5 py-1 text-xs">Live camera preview</span></div>:!isCamActive?<div className="rounded-2xl bg-slate-900/95 min-h-40 flex flex-col items-center justify-center gap-2 text-slate-300"><Camera className="w-8 h-8"/><span className="text-sm">Start camera to begin automatic screening</span></div>:null}
      {source==='esp32'&&isCamActive&&!displayedImage&&<div className="rounded-2xl bg-slate-900 min-h-40 flex flex-col items-center justify-center gap-2 text-slate-300"><LoaderCircle className="w-6 h-6 animate-spin"/><span className="text-sm">Waiting for ESP32-CAM snapshot…</span></div>}
    </>}
    {displayedImage&&<div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 space-y-2"><div className="flex flex-wrap justify-between items-center gap-2"><p className="text-xs font-bold text-slate-600">{isFrozen?'Frozen analysed frame':completed?(failed?'Last completed frame (latest scan failed)':'Latest analysed frame'):'First captured frame · awaiting result'}</p>{!isFrozen&&completed&&<span className="text-[11px] text-slate-500">{new Date(completed.at).toLocaleTimeString()}</span>}</div><Frame image={displayedImage} result={displayedResult}/>{displayedResult&&<div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2"><span className="text-sm font-semibold text-slate-800">{displayedResult.disease==='None'?'Inconclusive':displayedResult.disease}</span><span className="text-sm font-bold text-indigo-600">{Math.round(displayedResult.confidence*100)}% model score</span></div>}</div>}
    <div role="status" className={`flex items-start gap-2 text-sm p-3 rounded-xl ${failed?'bg-amber-50 text-amber-900':'bg-slate-100 text-slate-700'}`}>{busy&&<LoaderCircle className="w-4 h-4 mt-0.5 animate-spin shrink-0"/>}<div>{isFrozen?'Case frozen. Complete the assessment below.':status}{busy&&completed&&<p className="text-xs mt-1 text-slate-500">Previous completed result stays visible until the next result is ready.</p>}{failed&&completed&&<p className="text-xs mt-1">The displayed score belongs to the previous completed frame.</p>}</div></div>
    <div className="flex flex-wrap gap-2">
      {source==='upload'&&!isFrozen&&<button className={primary} disabled={busy||!image} onClick={()=>void analyseUpload()}>{busy?<LoaderCircle className="w-4 h-4 animate-spin"/>:<ScanLine className="w-4 h-4"/>}{busy?'Analysing…':'Analyse image'}</button>}
      {!isFrozen&&<button className={primary} disabled={!canFreeze} onClick={freeze}><Snowflake className="w-4 h-4"/> Capture / Freeze</button>}
      <button className={secondary} onClick={newCase}><RefreshCw className="w-4 h-4"/> New case</button>
    </div>
    {!isFrozen&&<p className="text-xs text-slate-500">Capture saves the latest supported analysed frame and its matching score. Live sampling repeats after each response; latency depends on camera and network. Model scores are not clinical accuracy.</p>}
  </section>;
}
