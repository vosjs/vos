---
'@vosjs/cli': minor
---

Two films no longer get the same music because both live in `film/`. Tracks that rank equally were ordered by the name of the film's own directory, which is `film` (or `take`) in every project that follows the guides; they are now ordered by the project the film stands in (the nearest package's name, else its directory). `vos score` also says a library track's maker and its licence as the library lists it, and plays the music of a film written as code at its full level when no voice is over it (`--gain` still says otherwise).
