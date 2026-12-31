// The filters that extensions add to Files. A filter names some files of the project, gives them a look of their own in the
// tree, and has a button that hides all others.
module.exports = function createFileFilters() {
  const filters = new Set(),followers = new Set();
  const tell = () => {for (const run of followers) run()};
  let open;
  return {
    all:() => [...filters],
    /** filter: {name, icon, files(), note()}, see addFileFilter() in extensions/api.js. */
    add(filter) {
      filters.add(filter);
      tell();
      return {update:tell,show:() => open?.(filter),remove() {
        filters.delete(filter);
        tell();
      }};
    },
    /** The look of a file in the tree: {name, kind, icon}, or nothing. */
    lookOf(path) {
      for (const {files} of filters) {
        const found = files()?.find(file => file.path === path);
        if (found) return found;
      }
    },
    /** changed(): other filters or files. open(filter): shows Files with this filter. */
    connect(changed,show) {
      followers.add(changed);
      open = show;
    }
  };
};
