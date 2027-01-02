// The page for a browser without a key.
import { COMMAND } from './release.mjs';

const HERE = `<h1>This browser has no key</h1>
<p>Circus starts agents on this computer, so it opens only with its key. Start Circus again in a terminal:
it finds the one that runs, and opens the address with the key.</p>
<pre>${COMMAND}</pre>`;
const OUTSIDE = `<h1>Connect this device</h1>
<p>Circus starts agents on your computer, so each device needs a code. Run this on the computer:</p>
<pre>${COMMAND} phone</pre>
<form><input name="code" aria-label="Code" placeholder="Code" required autofocus autocomplete="one-time-code" autocapitalize="characters" spellcheck="false">
<button>Connect</button><p role="alert"></p></form>
<script>
document.querySelector('form').onsubmit=async event=>{
  event.preventDefault();
  const alert=document.querySelector('[role=alert]'),ticket=event.target.code.value.replace(/[^a-z0-9]/gi,'').toUpperCase();
  alert.textContent='';
  try{
    const answer=await fetch('/ticket',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket})});
    if(!answer.ok)return alert.textContent='This code is wrong or too old. Run the command again for a new one.';
    localStorage.setItem('circus.key',(await answer.json()).key);
    location.replace('/');
  }catch{alert.textContent='The computer does not answer.'}
};
</script>`;

export const noKeyPage = isOutside => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Circus</title>
<meta name="viewport" content="width=device-width"><link rel="icon" href="/icon.svg">
<style>:root{color-scheme:light dark}body{max-width:32rem;margin:20vh auto;padding:0 1rem;font:15px/1.5 'Segoe UI',system-ui,sans-serif}
input,button{font:inherit;font-size:1.1rem;padding:.5rem .75rem;border-radius:.5rem;border:1px solid}input{width:11rem;letter-spacing:.1em}</style>
${isOutside ? OUTSIDE : HERE}</html>`;
