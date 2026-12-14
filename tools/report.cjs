// Keep the original diagnostics above a short, actionable recap.
module.exports = function summarize(ids, failures, issues) {
  const passed = ids.length - failures.length;
  console.log(`\n${passed}/${ids.length} checks passed`);
  // A single test ID can select multiple checks, e.g. both lookup cases.
  for (const id of new Set(ids)) {
    const total = ids.filter(key => key === id).length;
    const failed = failures.filter(key => key === id).length;
    const count = total > 1 ? ` (${total - failed}/${total})` : '';
    console.log(`  ${failed ? 'FAIL' : 'PASS'}  ${id}${count}`);
  }
  if (failures.length) {
    const first = failures[0];
    console.log(`Retry: make test TEST=${first}`);
    const issue = issues.indexOf(first);
    if (issue >= 0) {
      const number = String(issue + 1).padStart(2, '0');
      console.log(`First hint: hints/issue-${number}/hint-1.md`);
    }
    process.exitCode = 1;
  }
};
