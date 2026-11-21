```text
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
