// Picker API key, restricted in the Google Cloud Console to (a) the Picker
// API only and (b) HTTP referrers matching this page's URL. Both restrictions
// mean publishing this key here is safe — no other origin can use it, and it
// can't be used to access any other Google API. The actual file access uses
// the user's OAuth token, fetched from the extension over the bridge.
window.PICKER_API_KEY = "AIzaSyAxzAyNpcgvkLEEEUEn4T9N08_gksdpUmo";

// Name the picker pre-filters to. Must match BACKUP_FILE_NAME in
// solekey-extension/src/lib/crypto/constants.ts.
window.BACKUP_FILE_NAME = "encrypted_secrets_backup.db";
