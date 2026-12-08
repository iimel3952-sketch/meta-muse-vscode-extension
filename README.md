# Meta Muse for VS Code

Chat with Meta Muse inside VS Code.

## Install

1. Download `meta-muse-vscode-1.1.0.vsix`.
2. In VS Code, open Extensions.
3. Click `...` and choose **Install from VSIX...**.
4. Choose the `.vsix` file.
5. Click the Meta Muse icon in the Activity Bar.

## Set up chat

1. Get a Meta Model API key from https://dev.meta.ai
2. In VS Code, click **Set API Key** in the Meta Muse panel.
3. Paste your key. It is stored in VS Code Secret Storage.
4. Chat in the Meta Muse panel, or use `@muse` in VS Code Chat.

## Features

- Chat inside VS Code
- `@muse` chat participant in VS Code Chat
- Ask / Explain / Fix / Refactor selected code
- Ask about current file
- Model setting: `metaMuse.model` (default `muse-spark-1.3`)
- API base URL setting: `metaMuse.apiBaseUrl` (default `https://api.meta.ai/v1`)


## WhatsApp replies

Click **Send replies to WhatsApp**, paste your WhatsApp agent API key, enter your WhatsApp user ID, then click **Test WhatsApp**. After that, VS Code chat replies are also sent to WhatsApp on your iPhone.
