```text
-f <config> is optional everywhere: when omitted, Hortval looks for
config.yml (or .yaml) in, on Windows:

  1. the binary's own directory
  2. %PROGRAMDATA%\hortval        4. %PROGRAMDATA%\certeasy
  3. %APPDATA%\hortval           5. %APPDATA%\certeasy

and on Linux, /etc/<name> then ~/.config/<name> for the same two names.
The current working directory is NOT searched. The certeasy directories
are the pre-rename ones: still read, with a warning, removed in v2.

If more than one of those files exists, no directory wins: the command
refuses to start and names them, so -f says which one to use.
```
