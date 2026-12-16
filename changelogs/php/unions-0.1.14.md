## unions: 0.1.14 - 2026-12-15
### :bug: Bug Fixes
- preserve scalar types when serializing and deserializing unions by preferring an exact type match. Numbers and booleans are no longer coerced to strings, and numeric strings remain strings when the union includes a string member, unless a known open enum value matches. INF and NAN in a union of string and float now fail at JSON encoding instead of being sent as strings. Existing matching behavior is preserved when no exact match exists. *(commit by [@2ynn](https://github.com/2ynn))*
