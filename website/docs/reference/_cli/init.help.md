```text
Usage:
  hortval init [-o <path>] [--force]
      Asks you a short series of questions and writes a working
      configuration from your answers. Then offers to open a cold-start
      window, or to load a licence, so the server can start.

      CHANGES: writes one file, ./config.yml unless -o says otherwise. It
      creates no database, no directory and no service, and an existing file
      is never overwritten unless you pass --force.

      AFTERWARDS: read the file — it is plain YAML, and it is exactly what
      the server reads. Copy it to set up another machine, and edit what
      differs.

      It checks the file it just wrote before telling you it succeeded.
      Should that check fail, the fault is in this wizard and not in your
      answers; the file is left on disk and nothing else was created.

Options:
  --force                   overwrite the output file if it already exists
  -o <string>               Output path for the generated configuration
  --save-script <file>      also write the answers given, as a file --script
                            can replay. TIED TO THIS VERSION: the format is
                            not kept stable across releases, so regenerate
                            the script after an upgrade rather than
                            replaying an old one
  --script                  read the answers from standard input instead of
                            asking, as tag=value lines produced by
                            --save-script ON THIS VERSION. An answer it does
                            not find is refused and named, so a partial
                            script never writes half a configuration
```
