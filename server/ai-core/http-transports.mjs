// Protocol adapters only. No model IDs, business rules or credentials are embedded.
// Live calls require two opt-ins: createProvider.allowNetwork and this transport.enabled.
function wireSchema(value){if(Array.isArray(value))return value.map(wireSchema);if(!value||typeof value!=='object')return value;return Object.fromEntries(Object.entries(value).filter(([k])=>!['minimum','maximum','minLength','maxLength','minItems','maxItems'].includes(k)).map(([k,v])=>[k,wireSchema(v)]));}
export function createHttpTransport({apiKey,enabled=false,fetchImpl=globalThis.fetch,maxOutputTokens=16000,maxInputCharacters=350000}={}){
 return async({provider,model,system,input,schema,signal})=>{
  if(!enabled)throw new Error('NETWORK_DISABLED');if(!apiKey)throw new Error('API_KEY_REQUIRED');
  const content=JSON.stringify(input);if(content.length>maxInputCharacters)throw new Error('INPUT_BUDGET_EXCEEDED');
  const shape=wireSchema(schema);let url,body,headers={'Content-Type':'application/json'};
  if(provider==='openai'){
   url='https://api.openai.com/v1/responses';headers.Authorization=`Bearer ${apiKey}`;
   body={model,store:false,instructions:system,input:content,max_output_tokens:maxOutputTokens,text:{format:{type:'json_schema',name:'master_judgment',strict:true,schema:shape}}};
  }else if(provider==='gemini'){
   url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;headers['x-goog-api-key']=apiKey;
   body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:content}]}],generationConfig:{maxOutputTokens,responseMimeType:'application/json',responseJsonSchema:shape}};
  }else if(provider==='claude'){
   url='https://api.anthropic.com/v1/messages';headers['x-api-key']=apiKey;headers['anthropic-version']='2023-06-01';
   body={model,max_tokens:maxOutputTokens,system,messages:[{role:'user',content}],output_config:{format:{type:'json_schema',schema:shape}}};
  }else throw new Error('CUSTOM_TRANSPORT_REQUIRED');
  const response=await fetchImpl(url,{method:'POST',headers,body:JSON.stringify(body),signal,redirect:'error'});
  if(!response.ok)throw new Error('MODEL_HTTP_'+response.status); // Never log provider response or credentials.
  const data=await response.json();let text;
  if(provider==='openai'){
   if(data.status!=='completed'||data.output?.some(x=>x.content?.some(c=>c.type==='refusal')))throw new Error('MODEL_INCOMPLETE_OR_REFUSED');
   text=data.output?.flatMap(x=>x.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
  }else if(provider==='gemini'){
   if(data.candidates?.[0]?.finishReason!=='STOP')throw new Error('MODEL_INCOMPLETE_OR_REFUSED');
   text=data.candidates[0].content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
  }else{
   if(data.stop_reason!=='end_turn')throw new Error('MODEL_INCOMPLETE_OR_REFUSED');
   text=data.content?.filter(c=>c.type==='text').map(c=>c.text).join('');
  }
  if(!text||text.length>500000)throw new Error('MODEL_OUTPUT_INVALID');return JSON.parse(text);
 };
}
