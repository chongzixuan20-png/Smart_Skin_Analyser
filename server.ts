import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import {createServer as createViteServer} from 'vite';
import {normalizePrediction} from './inference.mjs';
const app=express();
app.use(express.json({limit:'8mb'}));
const key=process.env.ROBOFLOW_API_KEY;
const model=process.env.ROBOFLOW_MODEL_ID;
const threshold=Number(process.env.ROBOFLOW_THRESHOLD || '0.70');
const configured=!!key && !!model && /^[\w-]+\/\d+$/.test(model) && threshold>0 && threshold<=1;
app.get('/api/health',(_req,res)=>res.json({status:'ok',configured,model:model||null,espConfigured:!!process.env.ESP32_CAPTURE_URL}));
app.post('/api/analyze-skin',async(req,res)=>{
 if(!configured) return res.status(503).json({error:'Configure Roboflow API key, model ID and threshold in .env, then restart.'});
 const image=req.body?.imageBase64;
 if(typeof image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image)) return res.status(400).json({error:'A JPEG image is required.'});
 try{
 const url=new URL(`https://serverless.roboflow.com/${model}`);
 url.searchParams.set('api_key',key!);url.searchParams.set('confidence','10');
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:image.split(',')[1],signal:AbortSignal.timeout(25000)});
 if(!response.ok) return res.status(502).json({error:`Roboflow returned HTTP ${response.status}. Check model, key, credits and internet.`});
 const data=await response.json();
 const aliases=JSON.parse(process.env.ROBOFLOW_CLASS_MAP||'{}');
 return res.json(normalizePrediction(data,threshold,aliases));
 }catch{return res.status(502).json({error:'Inference failed or timed out. Check connection and model configuration.'});}
});
app.get('/api/esp32/frame',async(_req,res)=>{
 const address=process.env.ESP32_CAPTURE_URL;
 if(!address) return res.status(503).json({error:'Set ESP32_CAPTURE_URL in .env and restart.'});
 try{
 const url=new URL(address);
 if(url.protocol!=='http:' || !/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname)) throw Error('invalid address');
 const response=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
 if(!response.ok||!response.headers.get('content-type')?.includes('image/jpeg')) throw Error('not JPEG');
 const buffer=Buffer.from(await response.arrayBuffer());
 if(buffer.length>4_000_000||buffer[0]!==255||buffer[1]!==216) throw Error('invalid JPEG');
 res.set('Cache-Control','no-store').type('jpeg').send(buffer);
 }catch{res.status(502).json({error:'ESP32 snapshot unavailable. Check Wi-Fi, IP and /capture endpoint.'});}
});
async function start(){
 if(process.env.NODE_ENV!=='production') {const vite=await createViteServer({server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares);}
 else {app.use(express.static(path.join(process.cwd(),'dist')));app.get('*',(_req,res)=>res.sendFile(path.join(process.cwd(),'dist','index.html')));}
 app.listen(3000,'127.0.0.1',()=>console.log('Smart Skin Analyser: http://localhost:3000'));
}
start();
