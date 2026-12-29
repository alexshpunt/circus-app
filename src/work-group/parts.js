// Long work in parts. The host writes a line about each part and keeps it in the first step of the part,
// together with the ID of the last step.

// The last step can be a call of a script.
const holds = ({agentId,members}, id) => agentId === id || !!members?.includes(id);

/** Puts the steps into rows: `{id}` is a step, `{line,ids}` is a part. Steps without a line stay apart. */
module.exports = function splitParts(ids, stepOf, isLive) {
  const rows = [];
  for (let at = 0; at < ids.length;) {
    const {part} = stepOf(ids[at]),length = part ? lengthOf(ids.slice(at),stepOf,isLive) : 0;
    rows.push(length ? {line:part.line,ids:ids.slice(at,at + length)} : {id:ids[at]});
    at += length || 1;
  }
  return rows;
};

function lengthOf(ids, stepOf, isLive) {
  const {last} = stepOf(ids[0]).part;
  const end = ids.findIndex(id => holds(stepOf(id),last));
  if (end >= 0) return end + 1;
  // An agent can tell its last thought again with another ID.
  const next = ids.findIndex((id,i) => i > 0 && stepOf(id).part);
  if (next > 0) return next;
  // In live work, the last step can still come.
  return isLive ? 0 : ids.length;
}
