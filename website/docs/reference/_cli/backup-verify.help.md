```text
Usage:
  hortval backup verify --input <path> [--check quick|full] [--schema]
      Checks a backup file: that it is intact, and with --schema that it
      holds the tables this version expects.

      CHANGES NOTHING, and needs no configuration and no installation — so a
      backup can be checked on any machine with this binary.

      Repeatable. Checking the same file twice gives the same answer.

Options:
  --check <string>      Integrity check level: quick, full
  --input <string>      Path to the backup file
  --schema              Also verify that expected Hortval tables are present
```
