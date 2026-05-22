/*
 * Picker page for the SoleKey browser extension.
 *
 * Flow:
 *   1. User clicks "Pick from Google Drive" in the extension. The extension's
 *      service worker opens this page in a Chrome window with the extension's
 *      runtime id in the URL query: ?ext=<extId>.
 *   2. This page asks the extension for the user's Drive OAuth token over the
 *      externally_connectable channel.
 *   3. It loads Google Picker, hands it the token + this page's API key, and
 *      shows the file browser pre-filtered to encrypted_secrets_backup.db.
 *   4. When the user picks a file, this page sends { fileId, fileName } back
 *      to the extension. The extension persists those in chrome.storage.local
 *      and closes this window.
 */

const statusEl = document.getElementById("status");

function setStatus(text) {
  statusEl.textContent = text;
}

const EXT_ID_RE = /^[a-p]{32}$/; // chrome extension ids are 32 lowercase a–p chars
const params = new URLSearchParams(window.location.search);
const extId = params.get("ext");

if (!extId || !EXT_ID_RE.test(extId)) {
  setStatus("Open this page from the SoleKey extension.");
} else if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
  setStatus("This page only works in Chrome, opened from the SoleKey extension.");
} else {
  bootstrap();
}

function bootstrap() {
  sendToExtension({ type: "getPickerSetup" })
    .then((resp) => {
      if (!resp || !resp.ok) {
        setStatus(
          (resp && resp.error)
            ? `Couldn't get Drive token from SoleKey: ${resp.error}`
            : "Couldn't reach the SoleKey extension."
        );
        return;
      }
      const token = resp.data && resp.data.token;
      if (!token) {
        setStatus("SoleKey didn't return a Drive token. Sign in again, then retry.");
        return;
      }
      gapi.load("picker", { callback: () => buildPicker(token) });
    })
    .catch((e) => {
      setStatus(`Couldn't reach the SoleKey extension: ${e && e.message ? e.message : e}`);
    });
}

function buildPicker(token) {
  setStatus("Opening file picker…");
  const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
    .setQuery(window.BACKUP_FILE_NAME)
    .setIncludeFolders(false)
    .setMode(google.picker.DocsViewMode.LIST);

  const picker = new google.picker.PickerBuilder()
    .addView(view)
    .setOAuthToken(token)
    .setDeveloperKey(window.PICKER_API_KEY)
    .setTitle("Choose your SoleKey backup")
    .setCallback(onPickerEvent)
    .build();

  picker.setVisible(true);
}

function onPickerEvent(data) {
  const action = data[google.picker.Response.ACTION];
  if (action === google.picker.Action.PICKED) {
    const doc = data[google.picker.Response.DOCUMENTS][0];
    setStatus("Connecting…");
    sendToExtension({
      type: "fileChosen",
      fileId: doc[google.picker.Document.ID],
      fileName: doc[google.picker.Document.NAME],
    })
      .then((resp) => {
        if (resp && resp.ok) {
          setStatus("✓ Connected — closing…");
          setTimeout(() => window.close(), 1000);
        } else {
          setStatus(
            (resp && resp.error)
              ? `Couldn't save selection: ${resp.error}`
              : "Couldn't save selection."
          );
        }
      })
      .catch((e) => {
        setStatus(`Couldn't reach the SoleKey extension: ${e && e.message ? e.message : e}`);
      });
  } else if (action === google.picker.Action.CANCEL) {
    sendToExtension({ type: "cancelled" })
      .finally(() => window.close());
  }
}

function sendToExtension(message) {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(extId, message, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    } catch (e) {
      reject(e);
    }
  });
}
