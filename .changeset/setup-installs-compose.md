---
'@vosjs/cli': minor
---

`vos setup` installs the composing skill, `vos-compose`, with the others. It teaches an agent to write a piece of music as code for the engine `vos music` runs: the method, the notation, the engine's controls and sounds, genre pages and worked examples. Until now `vos music make` and its brief named the skill, and nothing installed it. The copy is the music engine's own, taken from its repository at the `@vosjs/music` version this package depends on, so the skill never teaches a control the installed engine lacks; under `--skills-from-catalog` it is still copied from this package, since the catalog does not hold it. `vos setup --remove` takes it back out, and `vos doctor` lists it. The rules block names the skill on its track line. The package is about 800 KB larger unpacked.
