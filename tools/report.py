"""Summarize checks for the Python labs in the order shown in the guide."""


def summarize(results, issues):
    print(f"\n{sum(results.values())}/{len(results)} checks passed")
    for name, ok in results.items():
        print(f"  {'PASS' if ok else 'FAIL'}  {name}")
    first = next((name for name, ok in results.items() if not ok), None)
    if first:
        issue = list(issues).index(first) + 1
        print(f"Retry: make test TEST={first}")
        print(f"First hint: hints/issue-{issue:02}/hint-1.md")
