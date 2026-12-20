// Called by the app's view controller: show('ios') or show('mac', enabled, useSettingsInsteadOfPreferences).
function show(platform, enabled, useSettingsInsteadOfPreferences) {
  document.body.classList.add('platform-' + platform);
  if (typeof enabled === 'boolean') {
    document.body.classList.toggle('state-on', enabled);
    document.body.classList.toggle('state-off', !enabled);
  } else {
    document.body.classList.remove('state-on', 'state-off');
  }
  if (platform === 'mac' && useSettingsInsteadOfPreferences === false) {
    var b = document.querySelector('button.open-preferences');
    if (b) b.textContent = 'Quit and open Safari Preferences…';
  }
}
function openPreferences() {
  try { webkit.messageHandlers.controller.postMessage('open-preferences'); } catch (e) {}
}
document.addEventListener('DOMContentLoaded', function () {
  var b = document.querySelector('button.open-preferences');
  if (b) b.addEventListener('click', openPreferences);
});
