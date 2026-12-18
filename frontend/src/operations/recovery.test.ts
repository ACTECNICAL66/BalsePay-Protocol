import { describe, expect, it } from 'vitest';
import { clearPending, readPending, savePending, type Pending } from './recovery';
function memory():Storage {const map=new Map<string,string>();return {get length(){return map.size;},clear(){map.clear();},getItem(k){return map.get(k)??null;},key(i){return [...map.keys()][i]??null;},removeItem(k){map.delete(k);},setItem(k,v){map.set(k,v);}};}
const item:Pending={scope:'admin',id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',input:{destination:'GEXAMPLE',amount:'1',description:''}};
describe('recuperación temporal de solicitudes',()=>{
 it('retiene datos e identificador sin guardar credenciales ni enlace, y permite borrarlos',()=>{
  const storage=memory();expect(readPending(storage)).toBeNull();savePending(storage,item);expect(readPending(storage)).toEqual(item);
  const raw=storage.getItem(storage.key(0)!)!;expect(raw).not.toContain('Bearer');expect(raw).not.toContain('checkout=');clearPending(storage);expect(readPending(storage)).toBeNull();
 });
 it('bloquea datos corruptos o inválidos y almacenamiento que falla',()=>{
  const storage=memory();savePending(storage,item);const name=storage.key(0)!;
  for(const bad of ['{',JSON.stringify({...item,scope:'otro'}),JSON.stringify({...item,id:'bad'}),JSON.stringify({...item,input:{...item.input,amount:'1'.repeat(50)}})]){storage.setItem(name,bad);expect(()=>readPending(storage)).toThrow();}
  const failed=memory();failed.setItem=()=>{throw Error('blocked');};expect(()=>savePending(failed,item)).toThrow();
 });
});
