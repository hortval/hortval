```text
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
