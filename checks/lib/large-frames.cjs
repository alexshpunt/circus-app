// A chat is a page of some MB in the `srcdoc` of its frame. Playwright handles this text again in each step
// in the frame: a click took 1.3 s, and now it takes 50 ms. The product keeps its frames as they are.
// The first step in a frame was slow too: the browser sent the text of 9 MB to Playwright, which took 1.3 s, and up to 6 s
// for each of the five pages of `live` next to another check. Now it takes 5 ms.
const {readFileSync} = require('node:fs');
const Module = require('node:module');

// Playwright takes a whole attribute apart to show its first characters.
const PREVIEW = 'const chars = [...input];';
const SHORT_PREVIEW = 'const chars = [...input.slice(0, 2 * cap + 2)];';
// Playwright asks for all attributes of a frame to get its IDs. The document in the frame knows the same ID without this
// text, and the IDs never change for one element. A frame of another origin does not show its document.
const DESCRIBE = /(async _(?:getContentFrame|adoptElementHandle)\(handle(?:, to)?\) \{\s+const nodeInfo = await )this\._client\.send\("DOM\.describeNode", \{\s+objectId: handle\._objectId\s+\}\)/g;
const SESSION = 'async _getContentFrame(handle) {';
const REMEMBER = `async _describeOnce(handle) {
        const key = await handle.evaluate(node => node.nodeName === 'IFRAME' ? node.checksKey ??= String(Math.random()) : null).catch(() => null);
        const known = this._knownFrames ??= new Map();
        const kept = key && known.get(key);
        if (kept && this._page.frameManager.frame(kept.node.frameId)) return kept;
        const found = key && await this._describeInside(handle).catch(() => null) || await this._client.send('DOM.describeNode', {objectId: handle._objectId});
        const {frameId, backendNodeId} = found.node;
        if (key && frameId) known.set(key, {node: {frameId, backendNodeId}});
        return found;
      }
      async _describeInside(handle) {
        const {result: {objectId}} = await this._client.send('Runtime.callFunctionOn', {objectId: handle._objectId, functionDeclaration: 'function() { return this.contentDocument?.documentElement; }'});
        if (!objectId) return null;
        try {
          const {node: {frameId}} = await this._client.send('DOM.describeNode', {objectId});
          if (!frameId) return null;
          const {backendNodeId} = await this._client.send('DOM.getFrameOwner', {frameId});
          return {node: {frameId, backendNodeId}};
        } finally {
          this._client.send('Runtime.releaseObject', {objectId}).catch(() => {});
        }
      }
      `;

function change(text) {
  if (!text.includes(PREVIEW) || !text.includes(SESSION) || text.match(DESCRIBE)?.length !== 2) return;
  return text.replaceAll(PREVIEW, SHORT_PREVIEW)
    .replace(DESCRIBE, '$1this._describeOnce(handle)')
    .replace(SESSION, () => REMEMBER + SESSION);
}

const load = Module._extensions['.js'];
Module._extensions['.js'] = function (module, file) {
  if (!file.endsWith('coreBundle.js')) return load.call(this, module, file);
  const changed = change(readFileSync(file, 'utf8'));
  if (changed) return module._compile(changed, file);
  console.warn('checks/lib/large-frames.cjs does not know this version of Playwright, so the checks are slow.');
  load.call(this, module, file);
};
