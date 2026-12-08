# Meta Muse for VS Code

Use Meta Muse from VS Code.

## Install

1. Download `meta-muse-vscode-0.5.0.vsix`.
2. In VS Code, open Extensions.
3. Click `...` → **Install from VSIX...**
4. Choose the `.vsix` file.
5. Click the **Meta Muse** icon in the Activity Bar.

## Sign in with your phone

1. Open the **Meta Muse** panel in VS Code.
2. Tap **Sign in with phone**.
3. Scan the QR code with your phone.
4. Sign in to Muse on your phone.
5. Back in VS Code, tap **I signed in on my phone** and enter the name/email you used.
6. VS Code marks this computer as signed in and opens Muse.

## What it does

- Sign in with your phone using a QR code and pairing code.

- Opens Muse from VS Code.
- Chat box in the Meta Muse panel.
- Ask about selected code.
- Explain selected code.
- Fix selected code.
- Refactor selected code.
- Ask about the current file.
- Right-click menu actions for selected code.
- Keyboard shortcuts:
  - `Ctrl+Alt+M` / `Cmd+Alt+M`: Open Meta Muse panel.
  - `Ctrl+Alt+A` / `Cmd+Alt+A`: Ask about selection.

Chat and code actions stay inside VS Code using the Meta Model API. Set your API key once with **Meta Muse: Set API Key**.

## Settings

- `metaMuse.url`: Muse web app URL. Default: `https://muse.ai`
- `metaMuse.openBrowserAfterCopy`: Open Muse after copying a prompt. Default: `true`

## Note

This extension opens Muse on the web and prepares code prompts. Sign-in happens on muse.ai. It does not store your Muse password or API key.


## Chat inside VS Code

1. Scan the QR code with your phone and sign in at dev.meta.ai.
2. Create a Meta Model API key.
3. In VS Code, click **Set API Key** and paste it.
4. Chat in the Meta Muse panel. Messages stay in VS Code.
