```text
Usage:
  hortval service eventlog [--install | --remove]
      Reports whether the Windows event log knows Hortval as a source, and
      with --install or --remove changes that.

      WHY IT MATTERS: without the registration the events ARE written, but
      nothing can display their text — Event Viewer and Get-WinEvent show an
      empty Message. The events are not lost; they are unreadable.

      CHANGES: nothing without a flag. --install adds the registration,
      --remove takes it away; neither touches the events themselves. Writing
      needs an elevated console, reading does not. Repeatable: a run that
      finds the state already right has nothing to do.

      hortval install does this for you. Use this after a manual
      installation, or to remove the registration.

Options:
  --install      register the source (elevation required)
  --remove       remove the registration (elevation required)
```
