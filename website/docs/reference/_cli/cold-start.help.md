```text
Usage:
  hortval cold-start <sub-command> [options]

Sub-commands:
  init     bootstrap without a licence, for one week
  extend   open a new 7-day window from now
  switch   correct the plan without moving the deadline
  status   report the plan, the deadline and the cap

  A plan's constraints — MaxCAs, AllowedDBs, … — apply for the whole window
  and at every serve until it expires or a real licence is installed.

  hortval cold-start <sub-command> -h   what one of them does, with its
                                        options
                                        and the exit codes it returns
  hortval cold-start -hh                all of them, expanded
```
