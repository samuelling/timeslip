# Timeslip for Safari (Mac, iPhone, iPad)

The Chrome extension in `../extension` runs in Safari unchanged; Apple's converter wraps it in a small
app whose only job is to install the extension.

## Make the Xcode project (on a Mac with Xcode)

```
./safari/make-xcode-project.sh
```

This writes `safari/Timeslip/Timeslip.xcodeproj` with a macOS app and an iOS app, each carrying the
extension. The project points at the files in `../extension`, so after `node build.js` a rebuild in
Xcode picks up changes; re-run the script only if files are added or removed.

## Run it on the Mac

1. Open `safari/Timeslip/Timeslip.xcodeproj`, pick the **Timeslip (macOS)** scheme and press Run.
2. Safari › Settings › Advanced: tick **Show features for web developers**. Then in the **Develop**
   menu, tick **Allow Unsigned Extensions** (needed again after each Safari restart while unsigned).
   With your team chosen under Signing & Capabilities this step isn't needed.
3. Safari › Settings › Extensions: tick **Timeslip**, and allow it on every website or when you click it.

## Run it on an iPhone or iPad

1. Connect the device (or pair it over Wi-Fi in Xcode's Devices window) and turn on Developer Mode on it
   (Settings › Privacy & Security › Developer Mode).
2. In Xcode pick the **Timeslip (iOS)** scheme, choose your team under Signing & Capabilities for both
   the app and the extension targets, select the device and press Run.
3. On the device: Settings › Apps › Safari › Extensions › Timeslip: turn it on and allow it on all
   websites. In Safari, tap the page menu (the button left of the address) to find Timeslip.

## Differences from Chrome

- No keyboard shortcut on iPhone and iPad; the dial at the bottom of the page is tapped instead.
- Safari asks you for site access in its own settings, so the "live mode" and "other sites too"
  switches depend on what you allowed there.
