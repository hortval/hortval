| Code | Meaning |
|---|---|
| `0` | the source was read and IS registered, or it was registered or removed as asked |
| `1` | refused: writing needs elevation, or the registry could not be read — never "it is not registered", which is 6 |
| `2` | bad invocation: --install and --remove together, an unknown flag, or an argument this command does not take |
| `6` | the read succeeded and the source is NOT registered. Its events are still written and nothing renders them; this is the code a script branches on before registering it |
