// A chat is a page of some MB in the `srcdoc` of its frame. Playwright handles this text again in each step
// in the frame: a click took 1.3 s, and now it takes 50 ms. The product keeps its frames as they are.
const {readFileSync} = require('node:fs');
const Module = require('node:module');

// Playwright takes a whole attribute apart to show its first characters.
const PREVIEW = 'const chars = [...input];';
const SHORT_PREVIEW = 'const chars = [...input.slice(0, 2 * cap + 2)];';
// Playwright asks for all attributes of a frame to get its IDs. These never change for one element.
const DESCRIBE = /(async _(?:getContentFrame|adoptElementHandle)\(handle(?:, to)?\) \{\s+const nodeInfo = await )this\._client\.send\("DOM\.describeNode", \{\s+objectId: handle\._objectId\s+\}\)/g;
const SESSION = 'async _getContentFrame(handle) {';
const REMEMBER = `async _describeOnce(handle) {
        const key = await handle.evaluate(node => node.nodeName === 'IFRAME' ? node.checksKey ??= String(Math.random()) : null).catch(() => null);
        const known = this._knownFrames ??= new Map();
        const kept = key && known.get(key);
        if (kept && this._page.frameManager.frame(kept.node.frameId)) return kept;
        const found = await this._client.send('DOM.describeNode', {objectId: handle._objectId});
        const {frameId, backendNodeId} = found.node;
        if (key && frameId) known.set(key, {node: {frameId, backendNodeId}});
        return found;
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
