// Local-only integration fixture. Never used by production or deployment scripts.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'..'),studentId='11111111-1111-4111-8111-111111111111';
async function start({port=0,mailMode='disabled'}={}){
 const {handle}=await import('../backend/src/index.js'),db=new DatabaseSync(':memory:');
 for(const f of fs.readdirSync(path.join(root,'backend/migrations')).filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync(path.join(root,'backend/migrations',f),'utf8'));
 const at=new Date().toISOString();db.prepare('INSERT INTO students(id,display_name,created_at,updated_at) VALUES(?,?,?,?)').run(studentId,'Assessment Test Student',at,at);
 db.prepare('INSERT INTO student_aliases(normalized_alias,student_id,created_at) VALUES(?,?,?)').run('assessment-test',studentId,at);
 const prep=(sql,args=[])=>({bind:(...v)=>prep(sql,v),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 const DB={prepare:sql=>prep(sql)};
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const key=await crypto.subtle.exportKey('jwk',pair.publicKey);key.kid='assessment-test';
 const issuer='https://assessment-test.cloudflareaccess.com',enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const signed=enc({alg:'RS256',kid:key.kid})+'.'+enc({iss:issuer,aud:'assessment-test',email:'teacher@example.test',exp:Math.floor(Date.now()/1000)+3600});
 const teacherToken=signed+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(signed))).toString('base64url');
 let origin;const mailRequests=[];
 const server=http.createServer(async(req,res)=>{
  try{
   res.setHeader('Cache-Control','no-store');
   const url=new URL(req.url,origin),p=url.pathname;
   if(p==='/word-check/preview/'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>本地词汇测试</title><body><h1>本地词汇测试</h1><p id="status">正在进入临时测试账号…</p><p>仅使用本机测试数据，不连接正式学生档案。服务关闭后记录清空。</p><button hidden id="retry" onclick="location.reload()">重试进入</button><script>
    (async()=>{
      const alias='assessment-test';
      const response=await fetch('/api/student/select',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({alias})});
      const data=await response.json();if(!response.ok)throw Error(data.error||'测试账号登录失败');
      localStorage.setItem('word-check.identity.v1.selected',JSON.stringify({...data.student,alias}));
      sessionStorage.removeItem('word-check.identity.v1.guest');
      location.replace('/word-check/#assessment');
    })().catch(error=>{document.getElementById('status').textContent='进入失败：'+error.message+'。请允许此本地页面保存网站数据后重试。';document.getElementById('retry').hidden=false});
    </script></body></html>`);return;
   }
   if(p.startsWith('/api/')){
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const response=await handle(new Request(url,{method:req.method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),{DB,FRONTEND_ORIGIN:origin,SELECT_LIMITER:{limit:async()=>({success:true})},ACCESS_ISSUER:issuer,ACCESS_AUD:'assessment-test',TEACHER_EMAIL:'teacher@example.test',...(mailMode==='disabled'?{}:{REPORT_EMAIL_ENABLED:'true',RESEND_API_KEY:'mock-fixture-only'})}, {fetcher:async(target,options)=>{
     if(target==='https://api.resend.com/emails'){mailRequests.push(JSON.parse(options.body));return mailMode==='sent'?new Response(JSON.stringify({id:'mock-email-'+mailRequests.length})):new Response(JSON.stringify({message:'Simulated provider unavailable'}),{status:503})}
     return new Response(JSON.stringify({keys:[key]}));
    }});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
   }
   if(p==='/word-check/student-config.js'){res.setHeader('Content-Type','text/javascript');res.end('window.WordCheckStudentConfig={apiBase:'+JSON.stringify(origin)+'};');return}
   let filename=path.resolve(root,decodeURIComponent(p.replace(/^\/word-check\//,'')));
   if(!filename.startsWith(root+path.sep)&&filename!==root)throw Error('outside root');
   if(fs.statSync(filename).isDirectory()){
    if(!p.endsWith('/')){res.writeHead(301,{Location:p+'/'});res.end();return}
    filename=path.join(filename,'index.html');
   }
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'})[path.extname(filename)]||'text/plain');res.end(fs.readFileSync(filename));
  }catch{res.writeHead(404);res.end('Not found')}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});origin='http://127.0.0.1:'+server.address().port;
 return {origin,db,teacherToken,mailRequests,close:async()=>{await new Promise(resolve=>server.close(resolve));db.close()}};
}
module.exports={start};
if(require.main===module)start({port:Number(process.env.ASSESSMENT_PREVIEW_PORT)||0}).then(({origin})=>console.log(origin+'/word-check/preview/')).catch(error=>{console.error(error);process.exitCode=1});
