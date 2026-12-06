const allowed = ['Chickenpox','Monkeypox','Acne','Psoriasis','Ringworm','Measles','warts','Healthy Skin'];
export function normalizePrediction(data, threshold=0.7, aliases={}) {
 const uncertain=(findings,confidence=0)=>({disease:'None',confidence,findings,isDisease:false});
 let list=Array.isArray(data?.predictions)?data.predictions:[];
 if (!list.length && typeof data?.top==='string') list=[{class:data.top,confidence:data.confidence}];
 if (!list.length && Array.isArray(data?.predicted_classes) && data.predictions && typeof data.predictions==='object') list=data.predicted_classes.map(c=>({class:c,confidence:data.predictions[c]?.confidence}));
 const ranked=list.filter(p=>typeof p.class==='string'&&Number.isFinite(p.confidence)&&p.confidence>=0&&p.confidence<=1).sort((a,b)=>b.confidence-a.confidence);
 console.table(
  ranked.map(p => ({
    Disease: p.class,
    Confidence: `${(p.confidence * 100).toFixed(2)}%`
  }))
);
console.log('\n========== MODEL PREDICTIONS ==========');

console.table(
  ranked.map(p => ({
    Class: p.class,
    Confidence: `${(p.confidence * 100).toFixed(2)}%`,
    Accepted: p.confidence >= threshold,
    Width: p.width,
    Height: p.height
  }))
);

console.log('Acceptance threshold:', threshold);
console.log('=======================================\n');
 const best=ranked[0]; if(!best) return uncertain('No supported prediction returned. This does not mean healthy skin.');
 if (best.confidence < threshold) {
  return uncertain(
    `Low confidence: ${best.class} (${(best.confidence * 100).toFixed(1)}%). Prediction is inconclusive.`,
    best.confidence
  );
}
 const key=best.class.toLowerCase().replace(/[^a-z0-9]/g,'');
 const disease=aliases[best.class] || allowed.find(c=>c.toLowerCase().replace(/[^a-z0-9]/g,'')===key) || ({mpox:'Monkeypox',tineacorporis:'Ringworm',wart:'warts',healthyskin:'Healthy Skin',healthy:'Healthy Skin'})[key];
 if(!allowed.includes(disease)) return uncertain(`Unsupported model label: ${best.class}`,best.confidence);
 const other = ranked.find(
  p => p.class !== best.class &&
       p.confidence >= threshold
);

if (other) {
  return uncertain(
    `Conflicting predictions: ${best.class} (${(best.confidence * 100).toFixed(1)}%) and ${other.class} (${(other.confidence * 100).toFixed(1)}%). Manual review recommended.`,
    best.confidence
  );
}
 const result={disease,confidence:best.confidence,isDisease:disease!=='Healthy Skin',findings:`Model label: ${best.class}. Experimental screening prediction, not a diagnosis.`};
 const w=data.image?.width,h=data.image?.height;
 if(w>0&&h>0&&[best.x,best.y,best.width,best.height].every(Number.isFinite)) {
 const x=Math.max(0,(best.x-best.width/2)/w*100),y=Math.max(0,(best.y-best.height/2)/h*100);
 result.box={x,y,width:Math.max(0,Math.min(100-x,best.width/w*100)),height:Math.max(0,Math.min(100-y,best.height/h*100))};
 }
 return result;
}
