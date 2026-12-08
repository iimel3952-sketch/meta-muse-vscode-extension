const vscode = require('vscode');

let extensionContext;
let museView;

function museUrl() {
  return vscode.workspace.getConfiguration('metaMuse').get('url') || 'https://muse.ai';
}

function openBrowser() {
  return vscode.env.openExternal(vscode.Uri.parse(museUrl()));
}

function selectionText() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return null;
  const text = editor.document.getText(editor.selection);
  if (!text.trim()) return null;
  return {
    text,
    language: editor.document.languageId,
    file: vscode.workspace.asRelativePath(editor.document.uri),
    start: editor.selection.start.line + 1,
    end: editor.selection.end.line + 1
  };
}

async function getApiKey() {
  return extensionContext.secrets.get('metaMuse.apiKey');
}

async function setApiKey() {
  const key = await vscode.window.showInputBox({
    title: 'Meta Muse API key',
    prompt: 'Paste your Meta Model API key. It is stored in VS Code Secret Storage.',
    password: true,
    ignoreFocusOut: true
  });
  if (!key) return;
  await extensionContext.secrets.store('metaMuse.apiKey', key.trim());
  vscode.window.showInformationMessage('Meta Muse API key saved. Chat now stays inside VS Code.');
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
}

async function clearApiKey() {
  await extensionContext.secrets.delete('metaMuse.apiKey');
  vscode.window.showInformationMessage('Meta Muse API key cleared.');
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
}

async function callMuseChat(messages) {
  const apiKey = await getApiKey();
  if (!apiKey) {
    const choice = await vscode.window.showWarningMessage(
      'Set your Meta Model API key to chat inside VS Code.',
      'Set API Key',
      'Get API Key'
    );
    if (choice === 'Set API Key') await setApiKey();
    if (choice === 'Get API Key') await vscode.env.openExternal(vscode.Uri.parse('https://dev.meta.ai'));
    return null;
  }
  const config = vscode.workspace.getConfiguration('metaMuse');
  const baseUrl = (config.get('apiBaseUrl') || 'https://api.meta.ai/v1').replace(/\/$/, '');
  const model = config.get('model') || 'muse-spark-1.3';
  const response = await fetch(baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ model, messages })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.error && data.error.message ? data.error.message : response.statusText;
    throw new Error('Meta Muse API error: ' + detail);
  }
  const choice = data.choices && data.choices[0];
  return choice && choice.message ? choice.message.content : '';
}

async function copyPromptAndOpen(prompt) {
  await vscode.env.clipboard.writeText(prompt);
  const openAfterCopy = vscode.workspace.getConfiguration('metaMuse').get('openBrowserAfterCopy');
  if (openAfterCopy) await openBrowser();
  vscode.window.showInformationMessage('Meta Muse prompt copied. Paste it into Muse.');
}

async function promptForSelection(action) {
  const sel = selectionText();
  if (!sel) {
    vscode.window.showWarningMessage('Select some code first, then run Meta Muse.');
    return;
  }
  const prompt = `${action}\n\nFile: ${sel.file}\nLines: ${sel.start}-${sel.end}\nLanguage: ${sel.language}\n\n\`\`\`${sel.language}\n${sel.text}\n\`\`\``;
  await sendChatMessage(prompt);
}

async function askFile() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('Open a file first, then run Meta Muse.');
    return;
  }
  const doc = editor.document;
  const text = doc.getText();
  const file = vscode.workspace.asRelativePath(doc.uri);
  const prompt = `Help me with this file. Explain what it does, find bugs, and suggest improvements.\n\nFile: ${file}\nLanguage: ${doc.languageId}\n\n\`\`\`${doc.languageId}\n${text}\n\`\`\``;
  await sendChatMessage(prompt);
}

function pairingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) code += '-';
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

async function signInWithPhone() {
  const code = pairingCode();
  await extensionContext.globalState.update('metaMuse.pairingCode', code);
  await vscode.commands.executeCommand('workbench.view.extension.metaMuse');
  vscode.window.showInformationMessage(`Scan the QR code with your phone, sign in to Muse, then tap I signed in on my phone. Code: ${code}`);
}

async function completePhoneSignIn() {
  const name = await vscode.window.showInputBox({
    title: 'Meta Muse phone sign-in',
    prompt: 'Name or email you signed in with on your phone',
    placeHolder: 'name@example.com'
  });
  if (!name) return;
  await extensionContext.globalState.update('metaMuse.signedInName', name);
  await extensionContext.globalState.update('metaMuse.signedInAt', new Date().toISOString());
  vscode.window.showInformationMessage(`Signed in to Meta Muse on this computer as ${name}.`);
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
  await openBrowser();
}

async function sendChatMessage(text) {
  const message = String(text || '').trim();
  if (!message) return;
  const history = extensionContext.globalState.get('metaMuse.chatHistory') || [];
  history.push({ role: 'user', text: message, at: new Date().toISOString() });
  await extensionContext.globalState.update('metaMuse.chatHistory', history.slice(-50));
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
  try {
    const messages = [
      { role: 'system', content: 'You are Meta Muse inside VS Code. Help with coding clearly and directly.' },
      ...history.slice(-20).map((item) => ({ role: item.role, content: item.text }))
    ];
    const reply = await callMuseChat(messages);
    if (reply) {
      history.push({ role: 'assistant', text: reply, at: new Date().toISOString() });
      await extensionContext.globalState.update('metaMuse.chatHistory', history.slice(-50));
    }
  } catch (error) {
    history.push({ role: 'assistant', text: String(error.message || error), at: new Date().toISOString() });
    await extensionContext.globalState.update('metaMuse.chatHistory', history.slice(-50));
  }
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
}

async function clearChat() {
  await extensionContext.globalState.update('metaMuse.chatHistory', []);
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
}

async function signOut() {
  await extensionContext.globalState.update('metaMuse.signedInName', undefined);
  await extensionContext.globalState.update('metaMuse.signedInAt', undefined);
  await extensionContext.globalState.update('metaMuse.pairingCode', undefined);
  vscode.window.showInformationMessage('Signed out of Meta Muse in VS Code.');
  if (museView) museView.webview.html = new MuseViewProvider().html(museView.webview);
}

class MuseViewProvider {
  resolveWebviewView(webviewView) {
    museView = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = this.html(webviewView.webview);
    webviewView.webview.onDidReceiveMessage(async (message) => {
      if (message.command === 'openBrowser') await openBrowser();
      if (message.command === 'askSelection') await promptForSelection('Help me with this code.');
      if (message.command === 'explainSelection') await promptForSelection('Explain this code clearly.');
      if (message.command === 'fixSelection') await promptForSelection('Find bugs in this code and give me the fixed version.');
      if (message.command === 'refactorSelection') await promptForSelection('Refactor this code to be cleaner and safer. Give me the updated code.');
      if (message.command === 'askFile') await askFile();
      if (message.command === 'signInWithPhone') await signInWithPhone();
      if (message.command === 'completePhoneSignIn') await completePhoneSignIn();
      if (message.command === 'signOut') await signOut();
      if (message.command === 'sendChat') await sendChatMessage(message.text);
      if (message.command === 'clearChat') await clearChat();
      if (message.command === 'setApiKey') await setApiKey();
      if (message.command === 'getApiKey') await vscode.env.openExternal(vscode.Uri.parse('https://dev.meta.ai'));
    });
  }

  html(webview) {
    const nonce = String(Date.now());
    const signedInName = extensionContext ? extensionContext.globalState.get('metaMuse.signedInName') : '';
    const code = extensionContext ? extensionContext.globalState.get('metaMuse.pairingCode') : '';
    const signInUrl = 'https://dev.meta.ai' + (code ? ('?vscodePairingCode=' + encodeURIComponent(code)) : '');
    const qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=12&data=' + encodeURIComponent(signInUrl);
    const history = extensionContext ? (extensionContext.globalState.get('metaMuse.chatHistory') || []) : [];
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const chatHtml = history.length
      ? history.map((item) => `<div class="msg ${item.role}"><strong>${item.role === 'user' ? 'You' : 'Muse'}</strong><div>${escapeHtml(item.text)}</div></div>`).join('')
      : '<p class="note">No messages yet. Type below and send to Muse.</p>';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-src https://muse.ai; img-src https://api.qrserver.com;">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-sideBar-background); padding: 14px; }
  h1 { font-size: 20px; margin: 0 0 6px; }
  p { color: var(--vscode-descriptionForeground); line-height: 1.45; }
  button { width: 100%; margin: 6px 0; padding: 10px 12px; border: 0; border-radius: 8px; cursor: pointer; color: var(--vscode-button-foreground); background: var(--vscode-button-background); font-weight: 600; }
  button.secondary { color: #ffffff; background: #3a3f4b; border: 1px solid #6b7280; }
  iframe { width: 100%; height: 520px; border: 1px solid var(--vscode-panel-border); border-radius: 10px; margin-top: 12px; background: white; }
  .note { font-size: 12px; }
  .card { border: 1px solid var(--vscode-panel-border); border-radius: 12px; padding: 12px; margin: 12px 0; text-align: center; }
  .code { font-size: 22px; font-weight: 800; letter-spacing: 2px; margin: 8px 0; }
  .qr { width: 260px; height: 260px; max-width: 100%; border-radius: 10px; background: white; padding: 8px; }
  .chat { border: 1px solid var(--vscode-panel-border); border-radius: 12px; padding: 12px; margin: 12px 0; }
  .messages { max-height: 320px; overflow: auto; display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; }
  .msg { background: var(--vscode-editor-background); border: 1px solid var(--vscode-panel-border); border-radius: 10px; padding: 8px 10px; white-space: pre-wrap; }
  textarea { width: 100%; box-sizing: border-box; min-height: 76px; resize: vertical; border-radius: 8px; border: 1px solid var(--vscode-input-border); color: var(--vscode-input-foreground); background: var(--vscode-input-background); padding: 9px; font-family: var(--vscode-font-family); }
</style>
</head>
<body>
  <h1>Meta Muse</h1>
  <p>Use Muse with your code. Select code, tap an action, then paste the copied prompt into Muse.</p>
  <div class="card">
    <strong>${signedInName ? 'Signed in on this computer' : 'Sign in with your phone'}</strong>
    <p>${signedInName ? signedInName : 'Scan with your phone, sign in, get your API key, then set it here to chat inside VS Code.'}</p>
    <img class="qr" src="${qrUrl}" alt="QR code to sign in to Muse on your phone"><div class="code">${code || 'Tap Sign in with phone'}</div><p class="note">Scan this QR code with your phone to sign in and use the VS Code extension.</p>
    <button id="phone">${signedInName ? 'Sign in with phone again' : 'Sign in with phone'}</button>
    ${signedInName ? '<button class="secondary" id="signout">Sign out</button>' : '<button class="secondary" id="complete">I signed in on my phone</button>'}
  </div>
  <div class="chat">
    <strong>Chat</strong>
    <div class="messages">${chatHtml}</div>
    <textarea id="chatInput" placeholder="Message Muse..."></textarea>
    <button id="sendChat">Send to Muse</button>
    <button class="secondary" id="clearChat">Clear chat</button>
    <p class="note">Chat stays inside VS Code. Set your Meta Model API key once, then send messages here.</p>
    <button class="secondary" id="setApiKey">Set API Key</button>
    <button class="secondary" id="getApiKey">Get API Key</button>
  </div>
  <button id="open">Open Muse</button>
  <button class="secondary" id="ask">Ask about selection</button>
  <button class="secondary" id="explain">Explain selection</button>
  <button class="secondary" id="fix">Fix selection</button>
  <button class="secondary" id="refactor">Refactor selection</button>
  <button class="secondary" id="file">Ask about current file</button>
  <p class="note">If Muse does not load inside this panel, use Open Muse. Sign-in happens on muse.ai.</p>
  <iframe src="${museUrl()}" title="Meta Muse"></iframe>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const send = (command) => vscode.postMessage({ command });
  document.getElementById('phone').onclick = () => send('signInWithPhone');
  const complete = document.getElementById('complete');
  if (complete) complete.onclick = () => send('completePhoneSignIn');
  const signout = document.getElementById('signout');
  if (signout) signout.onclick = () => send('signOut');
  document.getElementById('sendChat').onclick = () => {
    const input = document.getElementById('chatInput');
    vscode.postMessage({ command: 'sendChat', text: input.value });
    input.value = '';
  };
  document.getElementById('chatInput').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) document.getElementById('sendChat').click();
  });
  document.getElementById('clearChat').onclick = () => send('clearChat');
  document.getElementById('setApiKey').onclick = () => send('setApiKey');
  document.getElementById('getApiKey').onclick = () => send('getApiKey');
  document.getElementById('open').onclick = () => send('openBrowser');
  document.getElementById('ask').onclick = () => send('askSelection');
  document.getElementById('explain').onclick = () => send('explainSelection');
  document.getElementById('fix').onclick = () => send('fixSelection');
  document.getElementById('refactor').onclick = () => send('refactorSelection');
  document.getElementById('file').onclick = () => send('askFile');
</script>
</body>
</html>`;
  }
}

function activate(context) {
  extensionContext = context;
  const provider = new MuseViewProvider();
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('metaMuse.chat', provider),
    vscode.commands.registerCommand('metaMuse.openPanel', async () => {
      await vscode.commands.executeCommand('workbench.view.extension.metaMuse');
    }),
    vscode.commands.registerCommand('metaMuse.openInBrowser', openBrowser),
    vscode.commands.registerCommand('metaMuse.signInWithPhone', signInWithPhone),
    vscode.commands.registerCommand('metaMuse.signOut', signOut),
    vscode.commands.registerCommand('metaMuse.setApiKey', setApiKey),
    vscode.commands.registerCommand('metaMuse.clearApiKey', clearApiKey),
    vscode.commands.registerCommand('metaMuse.askSelection', () => promptForSelection('Help me with this code.')),
    vscode.commands.registerCommand('metaMuse.explainSelection', () => promptForSelection('Explain this code clearly.')),
    vscode.commands.registerCommand('metaMuse.fixSelection', () => promptForSelection('Find bugs in this code and give me the fixed version.')),
    vscode.commands.registerCommand('metaMuse.refactorSelection', () => promptForSelection('Refactor this code to be cleaner and safer. Give me the updated code.')),
    vscode.commands.registerCommand('metaMuse.askFile', askFile)
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
