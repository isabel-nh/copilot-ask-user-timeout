# copilot-ask-user-timeout

A GitHub Copilot extension port of `claude-unattended-stop`. If an `ask_user` question gets no answer within the time limit, the extension closes the question. The model then continues or stops on its own judgment.

## Behavior

- The extension listens for `elicitation.requested` and `user_input.requested` session events and starts a timer for each.
- If the timer expires, the extension resolves the pending request through `session.rpc.ui`.
  - A form question is cancelled. The model reads `User cancelled the request.`
  - A legacy text question receives the answer `User failed to answer. The question closed after M:SS with no answer.`
- If the user answers first, the matching `completed` event clears the timer.
- Each closed question is logged to `~/.copilot/logs/ask-user-timeout.log` and to the session log.

## Differences from the Claude mod

- No status line countdown. Copilot extensions have no status line API.
- The form tool reports a cancel, not the text `User failed to answer`.
- The RPC methods are marked experimental in the Copilot SDK.

## Install

1. Copy `extension.mjs` to `~/.copilot/extensions/ask-user-timeout/extension.mjs`.
2. Reload extensions or restart Copilot.
3. Optional: write `{"timeoutSeconds": 300}` to `~/.copilot/ask-user-timeout.json`. The default is 300. A value of 0 or less uses the default.
