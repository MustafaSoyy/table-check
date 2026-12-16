# Table Check

Audit a CSV before importing it. The report counts affected records separately from individual issues so a single bad row cannot inflate the rejected row count.

## Pipeline usage

Pipe CSV with `node engine.js -`. For semicolon data keyed by name, use `node engine.js - ';' name`. Input is still parsed in memory.

## Reproduce two errors in one row

Run from the repository root with Node.js 22+ and Bash. No package installation is required.

```bash
node --test contract.test.cjs
printf 'id,date\n1,2024-02-29\n1,2025-02-29\n' > sample.csv
node engine.js sample.csv
```

The command intentionally exits with **1**. Of two data rows, one is flagged. Record 3 reuses the ID from record 2 and contains a date that does not exist. The header counts as record 1.

## Import checks

- Run `node engine.js file.csv` for commas and a first-column key. Use `node engine.js file.csv ";" code` for a semicolon delimiter and a key named code.
- [The parser](engine.js) handles quoted delimiters, escaped double quotes and multiline fields. Headers must be unique and nonempty.
- Values are trimmed for validation. Empty values, inconsistent row widths and duplicate keys are flagged. Headers ending in email trigger a basic format check. Calendar validation (YYYY-MM-DD) applies to date, separated names like start_date and suffixes like startDate or STARTDATE. A word like candidate is left alone. Use a single delimiter other than a quote or line break.

| Exit | Meaning |
| --- | --- |
| 0 | No records flagged |
| 1 | Inspect the issues array before import |
| 2 | Input, header, key selection or parsing error |

The file is loaded in memory. Email checks cannot verify deliverability. The tool reports findings without editing the source file.

[Read the regression tests](contract.test.cjs)
