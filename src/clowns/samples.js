// Stands in for the clowns of Circus Core in the prototype. They go with the page.
module.exports = () => {
  const clowns = new Map();
  return async ({method,path,body}) => {
    const id = path.split(/[/?]/)[2];
    if (method === 'GET') return {status:200,body:[...clowns.values()]};
    if (method === 'DELETE') return {status:clowns.delete(id) ? 204 : 404};
    const {task,...about} = method === 'POST' ? body : body.changes,known = clowns.get(id);
    const clown = known ? {...known,...about,version:known.version + 1}
      : {id:crypto.randomUUID(),version:1,folder:'~/.circus/clowns/' + about.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-'),archived:false,...about};
    clowns.set(clown.id,clown);
    return {status:200,body:clown};
  };
};
