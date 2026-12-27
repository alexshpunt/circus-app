// The browser checks take all processors for minutes, so they run only on a machine that is marked for them.
if (process.env.CHECKS_MACHINE !== '1') {
  console.error('The browser checks do not run on this machine, see "Checks" in docs/development.md.');
  process.exit(3);
}
