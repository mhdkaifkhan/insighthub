import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8000000});
const files=git('ls-files','-z').split('\0').filter(Boolean);
const blocked=files.filter(f=>/(^|\/)(\.local|\.vercel|\.env(?!\.example)|node_modules)|\.(sqlite|pem|key|csv|xlsx|ndjson|log)$/i.test(f));
for(const f of files){
 if(f.endsWith('.png'))continue;
 const value=git('show',':'+f);
 if(/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|(?:ghp_|github_pat_|sk_live_|re_)[a-zA-Z0-9_-]{24,}|postgres(?:ql)?:\/\/[^\s]+:[^\s]+@|(?:BETTER_AUTH_SECRET|GOOGLE_CLIENT_SECRET|RESEND_API_KEY)=[^\s]{12,}/.test(value))blocked.push(f);
}
if(blocked.length){console.error('Review blocked paths:',blocked);process.exitCode=1;}else console.log('Scanned '+files.length+' indexed paths. No matching secret or private-data patterns.');
