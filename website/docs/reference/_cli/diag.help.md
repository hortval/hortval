```text
Usage:
  hortval diag [remote] [-f <config>] [--detail]
      Reports what each account can actually do, by TRYING it: read the
      directories, reach the database, apply your configuration's rules,
      reach your CA and its certificate template.

      CHANGES NOTHING. No certificate is requested and nothing stays behind:
      a write check creates a file and removes it, and the database is only
      read — no schema change is applied. It does not go through the start,
      so it answers on a machine where `serve` refuses to start.
      Repeatable.

      WHEN TO RUN IT: a start that fails, or a right you think is missing.
      Comparing the two halves is what identifies it — a check that passes
      for you and fails for the service account is a permission, not a
      configuration.

          hortval diag          both halves: what you can do, then what the
                                account that runs this installation can do
          hortval diag remote   the second half only

      Each half names the account it answers for. With no service account
      declared you are both, so the two halves run here and no service is
      started.

      A line saying "failed" is not always a defect: for a deliberately
      least-privileged account it is often the correct answer. The same
      checks run at every start of the service, so a cause is named there
      rather than a symptom.

Options:
  --detail         say what each check found, not only its verdict
  -f <config>      config to read
```
