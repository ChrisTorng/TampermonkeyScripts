// Replace only the code of an existing Cloudflare Worker; never provision or migrate resources.
import { readFile } from 'node:fs/promises';
const [worker, main, ...modules] = process.argv.slice(2);
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env;
if (!token || !account) throw Error('Configure CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in Actions settings.');
if (!worker || !main || !/^[a-z0-9-]+$/.test(worker)) throw Error('Invalid Worker or module');
const base = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent(account) + '/workers/scripts/' + encodeURIComponent(worker);
const headers = { Authorization: 'Bearer ' + token };
const existing = await fetch(base, { headers });
if (!existing.ok) throw Error('Existing Worker could not be read: HTTP ' + existing.status);
await existing.body?.cancel();
const form = new FormData();
form.append('metadata', new Blob([JSON.stringify({main_module: main})], {type:'application/json'}));
for (const path of [main, ...modules]) {
  form.append(path, new Blob([await readFile(path)], {type: path.endsWith('.wasm') ? 'application/wasm' : 'application/javascript+module'}), path);
}
const response = await fetch(base + '/content', {method:'PUT', headers, body:form});
const result = await response.json();
if (!response.ok || !result.success) throw Error('Worker upload failed: HTTP ' + response.status + ' ' + JSON.stringify(result.errors));
const live = await fetch(base, {headers});
if (!live.ok) throw Error('Deployed Worker could not be read: HTTP ' + live.status);
await live.body?.cancel();
console.log('Worker content uploaded and readable; existing bindings, routes and data were not explicitly changed.');
