// The database of an extension for the checks, as windows/ExtensionDatabases.cs gives it in the app.
const {DatabaseSync} = require('node:sqlite');

module.exports = function openDatabase(file = ':memory:') {
  const database = new DatabaseSync(file);
  return {
    async run(statements) {
      database.exec('BEGIN');
      try {
        const results = statements.map(({sql,values = []}) => database.prepare(sql).all(...values));
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    close:() => database.close()
  };
};
