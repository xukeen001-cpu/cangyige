import {createHmac,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink,readdir} from 'node:fs/promises';
import {join} from 'node:path';
export function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
export function privateKey(secret,value){if(typeof secret!=='string'||secret.length<32)throw new Error('CACHE_SECRET_REQUIRED');return createHmac('sha256',secret).update(canonical(value)).digest('hex');}
export class MemoryCache{
 constructor({now=Date.now,maxEntries=100}={}){this.now=now;this.maxEntries=maxEntries;this.rows=new Map();}
 async get(key){const row=this.rows.get(key);if(!row)return null;if(row.expires<=this.now()){this.rows.delete(key);return null;}return structuredClone(row.value);}
 async set(key,value,ttlMs){if(this.rows.size>=this.maxEntries)this.rows.delete(this.rows.keys().next().value);this.rows.set(key,{expires:this.now()+ttlMs,value:structuredClone(value)});}
 async delete(key){this.rows.delete(key);}
}
// Local-development durable store. Production can supply a D1/R2 implementation of get/set/delete.
// Every record is authenticated and encrypted; filenames contain HMAC identifiers only.
export class EncryptedFileCache{
 constructor({directory,key,now=Date.now}){if(!Buffer.isBuffer(key)||key.length!==32)throw new Error('CACHE_AES_256_KEY_REQUIRED');this.directory=directory;this.key=key;this.now=now;}
 path(id){if(!/^[a-f0-9]{64}$/.test(id))throw new Error('INVALID_CACHE_ID');return join(this.directory,id+'.enc');}
 async get(id){let bytes;try{bytes=await readFile(this.path(id));}catch(e){if(e.code==='ENOENT')return null;throw e;}const decipher=createDecipheriv('aes-256-gcm',this.key,bytes.subarray(0,12));decipher.setAAD(Buffer.from(id));decipher.setAuthTag(bytes.subarray(12,28));const row=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString());if(row.expires<=this.now()){await this.delete(id);return null;}return row.value;}
 async set(id,value,ttlMs){await mkdir(this.directory,{recursive:true,mode:0o700});const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',this.key,nonce);cipher.setAAD(Buffer.from(id));const encrypted=Buffer.concat([cipher.update(JSON.stringify({expires:this.now()+ttlMs,value})),cipher.final()]);const destination=this.path(id),temporary=destination+'.'+randomBytes(8).toString('hex')+'.tmp';await writeFile(temporary,Buffer.concat([nonce,cipher.getAuthTag(),encrypted]),{mode:0o600});await rename(temporary,destination);}
 async delete(id){await unlink(this.path(id)).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 async purgeExpired(){for(const name of await readdir(this.directory).catch(e=>{if(e.code==='ENOENT')return [];throw e;})){if(/^[a-f0-9]{64}\.enc$/.test(name))await this.get(name.slice(0,-4));}}
}
