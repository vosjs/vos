---
'@vosjs/cli': minor
---

A push can say which model made it: `VOS_MODEL=<model id> vos push …` adds the model to the client string a version records, in parentheses (`claude-code/2.1.346 vos-cli (claude-opus-5-5)`), and GitHub Copilot's own `COPILOT_MODEL` is read when `VOS_MODEL` is unset. No other agent puts its model in the environment, so the agent states it; a value that is not a plain model id is ignored. The detected agent now carries its version too, where `AI_AGENT` holds one (Claude Code's does). The whole string stays within the 60 characters the platform stores: the agent's version gives way first, then the model. The block `vos setup` writes asks agents to name their model on every command that writes. The string stays display-only: the credential decides who pushed.
