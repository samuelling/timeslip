#!/bin/bash
# Builds the Safari Xcode project (Mac + iPhone/iPad apps carrying the extension) from extension/.
# Needs Xcode. Then dresses the container app: its window (safari/app/Main.html etc.), its icons,
# the signing team, the App Store category and the export-compliance answer.
#   BUILD=2 ./safari/make-xcode-project.sh     # build number (default 1)
set -e
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$here")"
cd "$root"
node build.js >/dev/null 2>&1 || true            # refresh extension/wayback.js if node is installed
TEAM="${TEAM:-Y4HDFDP479}"
BUNDLE="${BUNDLE:-com.samuelling.timeslip}"
xcrun safari-web-extension-converter extension \
  --project-location "$here" \
  --app-name Timeslip \
  --bundle-identifier "$BUNDLE" \
  --swift --force --no-open
P="$here/Timeslip"
VERSION=$(/usr/bin/python3 -c 'import json;print(json.load(open("extension/manifest.json"))["version"])')
P="$P" APP="$here/app" TEAM="$TEAM" VERSION="$VERSION" BUILD="${BUILD:-1}" /usr/bin/python3 - <<'PY'
import os, re, glob, shutil
P, APP = os.environ['P'], os.environ['APP']
# 1. The app's window
main = glob.glob(os.path.join(P, '**', 'Main.html'), recursive=True)
for m in main:
    src = open(m).read()
    css = re.search(r'href="([^"]*Style\.css)"', src); js = re.search(r'src="([^"]*Script\.js)"', src)
    icon = re.search(r'src="([^"]*Icon\.png)"', src)
    t = open(os.path.join(APP, 'Main.html')).read()
    t = t.replace('{{CSS}}', css.group(1) if css else '../Style.css').replace('{{JS}}', js.group(1) if js else '../Script.js').replace('{{ICON}}', icon.group(1) if icon else '../Icon.png')
    open(m, 'w').write(t)
for name in ('Style.css', 'Script.js', 'Icon.png'):
    for f in glob.glob(os.path.join(P, '**', name), recursive=True):
        shutil.copyfile(os.path.join(APP, name), f)
# 2. App icons
for d in glob.glob(os.path.join(P, '**', 'AppIcon.appiconset'), recursive=True):
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    for f in os.listdir(os.path.join(APP, 'AppIcon.appiconset')):
        shutil.copyfile(os.path.join(APP, 'AppIcon.appiconset', f), os.path.join(d, f))
# 3. Build settings (classic project.pbxproj, or the JSON-style project.xcproj of newer Xcode)
team, ver, build = os.environ['TEAM'], os.environ['VERSION'], os.environ['BUILD']
files = glob.glob(os.path.join(P, '*.xcodeproj', 'project.pbxproj')) + glob.glob(os.path.join(P, '*.xcodeproj', 'project.xcproj'))
pb = files[0]; s = open(pb).read()
if pb.endswith('.xcproj'):
    s = re.sub(r'\n\s*"DEVELOPMENT_TEAM": "[^"]*",', '', s)
    s = re.sub(r'(\n(\s*)"CODE_SIGN_STYLE": "Automatic",)', lambda m: m.group(1) + '\n' + m.group(2) + '"DEVELOPMENT_TEAM": "%s",' % team, s)
    s = re.sub(r'"MARKETING_VERSION": "[^"]*"', '"MARKETING_VERSION": "%s"' % ver, s)
    s = re.sub(r'"CURRENT_PROJECT_VERSION": "[^"]*"', '"CURRENT_PROJECT_VERSION": "%s"' % build, s)
    if 'ITSAppUsesNonExemptEncryption' not in s:
        s = re.sub(r'(\n(\s*)"INFOPLIST_KEY_CFBundleDisplayName": "Timeslip",)', lambda m: m.group(1) + '\n' + m.group(2) + '"INFOPLIST_KEY_ITSAppUsesNonExemptEncryption": "NO",\n' + m.group(2) + '"INFOPLIST_KEY_LSApplicationCategoryType": "public.app-category.utilities",', s)
else:
    s = re.sub(r'\n\s*DEVELOPMENT_TEAM = [^;]*;', '', s)
    s = re.sub(r'(buildSettings = \{\n)', r'\1\t\t\t\tDEVELOPMENT_TEAM = %s;\n' % team, s)
    s = re.sub(r'MARKETING_VERSION = [^;]*;', 'MARKETING_VERSION = %s;' % ver, s)
    s = re.sub(r'CURRENT_PROJECT_VERSION = [^;]*;', 'CURRENT_PROJECT_VERSION = %s;' % build, s)
    def app_keys(m):
        block = m.group(0)
        if 'GENERATE_INFOPLIST_FILE = YES' in block and 'Extension' not in block and 'ITSAppUsesNonExemptEncryption' not in block:
            block = block.replace('GENERATE_INFOPLIST_FILE = YES;', 'GENERATE_INFOPLIST_FILE = YES;\n\t\t\t\tINFOPLIST_KEY_ITSAppUsesNonExemptEncryption = NO;\n\t\t\t\tINFOPLIST_KEY_LSApplicationCategoryType = "public.app-category.utilities";')
        return block
    s = re.sub(r'buildSettings = \{.*?\n\t\t\t\};', app_keys, s, flags=re.S)
open(pb, 'w').write(s)
print('version', ver, 'build', build, '| windows', len(main), '| team set in', s.count('DEVELOPMENT_TEAM'), 'places | export key in', s.count('ITSAppUsesNonExemptEncryption'), '|', os.path.basename(pb))
PY
echo "Project: $P/Timeslip.xcodeproj"
xcodebuild -list -project "$P/Timeslip.xcodeproj" | sed -n '/Schemes/,$p'
