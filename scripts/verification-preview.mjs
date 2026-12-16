import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';

const root=new URL('../verification-site/',import.meta.url);
const {headers:[{headers:rules}]}=JSON.parse(readFileSync(new URL('vercel.json',root),'utf8'));
const headers=Object.fromEntries(rules.map(({key,value})=>[key,value]));
const pages={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/verify.js':['verify.js','text/javascript; charset=utf-8']};
createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const page=Object.hasOwn(pages,path)?pages[path]:null;
 if(req.method!=='GET'||!page){res.writeHead(404,headers).end();return;}
 const [file,type]=page;
 res.writeHead(200,{...headers,'Content-Type':type});
 res.end(readFileSync(new URL(file,root)));
}).listen(3004,'127.0.0.1',()=>console.log('Verification page preview: http://localhost:3004'));
