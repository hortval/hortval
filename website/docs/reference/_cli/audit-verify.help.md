```text
Usage:
  hortval audit verify [-f <config>] | -trust <fingerprint>
                       [-dir <directory>] [-from <segment>]
      Checks that the audit trail has not been altered: every line carries a
      signature over its own content and over the line before it, and this
      walks the whole history, oldest file first.

      CHANGES NOTHING. Safe to run at any time, on a running installation.

      With -trust it needs NO database: give the fingerprint of the key to
      anchor on, which is the one element that has to reach you another way.
      That is the route for someone auditing rather than operating.

      -dir says which directory holds the trail. Without it, the trail is
      looked for beside the configuration — which works even for an account
      that cannot read that configuration — and what was assumed is printed
      before the verdict.

      With -f it adds one thing, and only one: the installation the chain is
      anchored on is compared with what the licence records, so an intact
      trail is not blamed for a change made elsewhere.

      Every anomaly is reported, not just the first: the file, the line, and
      what does not match. A missing file is named by the segment that
      followed it, so a trail with gaps still answers for the parts you
      hold.

      -from says where the history starts, for an installation that applies
      a retention: what precedes the segment you name is out of scope and is
      not read. A gap AFTER that point is still reported.

Options:
  --dir <directory>          the directory holding the audit trail; the
                             trail is then checked without opening a
                             database
  -f <config>                path to the config file (YAML); omitted, the
                             standard locations are searched
  --from <segment>           the segment the history starts at; what
                             precedes it is out of scope and is not checked
  --trust <fingerprint>      the fingerprint of the key to anchor on, as it
                             was given to you; without it the trail's own
                             newest key is used and the conclusion says what
                             that leaves unestablished
```
