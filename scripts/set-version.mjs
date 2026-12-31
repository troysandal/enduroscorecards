// Sets the version and build number of the iOS and Android apps together, so they can't drift apart.
//   npm run set-version 1.1 9
// The version is what users see. The build number must go up for every upload to either store, and both apps
// share it, so use one higher than the highest build in App Store Connect and Play Console.
import { readFileSync, writeFileSync } from 'node:fs';

const [version, buildText, ...extra] = process.argv.slice(2);
if (
  extra.length ||
  !/^\d+\.\d+(\.\d+)?$/.test(version ?? '') ||
  !/^[1-9]\d*$/.test(buildText ?? '')
) {
  fail('Usage: npm run set-version <version> <build>, for example: npm run set-version 1.1 9');
}
const build = Number(buildText);

const GRADLE = 'android/app/build.gradle';
const XCODE = 'ios/App/App.xcodeproj/project.pbxproj';
const PLIST = 'ios/App/App/Info.plist';

const files = new Map();
const read = (path) =>
  files.get(path) ?? readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Nothing is written until every edit has matched, so a failure leaves all the files alone. */
function edit(path, pattern, value, count) {
  const text = read(path);
  const found = [...text.matchAll(pattern)].length;
  if (found !== count) {
    fail(`${path}: expected ${count} of ${pattern}, found ${found}. Nothing was changed.`);
  }
  files.set(
    path,
    text.replace(pattern, (_, before, _old, after) => before + value + after),
  );
}

function editJson(path, change) {
  const json = JSON.parse(read(path));
  change(json);
  files.set(path, JSON.stringify(json, null, 2) + '\n');
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const CODE = /(\bversionCode )(\d+)()/g;
const XCODE_BUILD = /(\bCURRENT_PROJECT_VERSION = )(\d+)(;)/g;

const current = Math.max(
  ...[...read(GRADLE).matchAll(CODE), ...read(XCODE).matchAll(XCODE_BUILD)].map((m) =>
    Number(m[2]),
  ),
);
if (build <= current) {
  fail(`Build ${build} must be higher than the current build, ${current}.`);
}
if (!read(PLIST).includes('<string>$(CURRENT_PROJECT_VERSION)</string>')) {
  fail(
    `${PLIST}: CFBundleVersion must be $(CURRENT_PROJECT_VERSION), or iOS ignores the build number. Nothing was changed.`,
  );
}

edit(GRADLE, CODE, build, 1);
edit(GRADLE, /(\bversionName ")([^"]*)(")/g, version, 1);
// The app's Debug and Release configurations
edit(XCODE, XCODE_BUILD, build, 2);
edit(XCODE, /(\bMARKETING_VERSION = )([\d.]+)(;)/g, version, 2);

// npm needs three numbers
const npmVersion = version.split('.').length === 2 ? `${version}.0` : version;
editJson('package.json', (json) => {
  json.version = npmVersion;
});
editJson('package-lock.json', (json) => {
  json.version = json.packages[''].version = npmVersion;
});

for (const [path, text] of files) {
  writeFileSync(new URL(`../${path}`, import.meta.url), text);
}
console.log(`iOS and Android are now ${version} (${build}):\n  ${[...files.keys()].join('\n  ')}`);
