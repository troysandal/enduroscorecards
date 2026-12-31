// Runs the Cypress suite in parallel groups of about equal length, against the dev server that is
// already running.
//
//   npm run test:e2e                            # every spec
//   npm run test:e2e -- --groups 3              # with another number of groups
//   npm run test:e2e -- --group 2/6             # only group 2 of 6 (CI runs each on its own machine)
//   npm run test:e2e -- --update-timings        # also save how long each spec took
//   npm run test:e2e -- --config baseUrl=...    # anything else goes to Cypress
//
// Groups are worked out from cypress/timings.json on every run. A spec that isn't in it still runs.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, stripVTControlCharacters } from 'node:util';

const DEFAULT_GROUPS = 6;
const SPEC_LIMIT = 60; // seconds; a longer spec file should be split by topic
const UNKNOWN_SPEC = 20; // seconds, for a spec without a timing
const SPEC_STARTUP = 2; // seconds Cypress needs between specs

const root = fileURLToPath(new URL('..', import.meta.url));
const timingsPath = `${root}cypress/timings.json`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const options = {
  groups: { type: 'string' },
  group: { type: 'string' },
  'update-timings': { type: 'boolean' },
};
const { tokens } = parseArgs({ options, strict: false, allowPositionals: true, tokens: true });
const ownOptions = {};
const ownArgs = new Set(); // positions in the command line
for (const token of tokens) {
  if (token.kind !== 'option') {
    continue;
  }
  if (token.name === 'spec' || token.name === 's') {
    fail('To run single specs use: npx cypress run --spec <files>');
  }
  if (token.name in options) {
    if (options[token.name].type === 'string' && !token.value) {
      fail(`--${token.name} needs a value`);
    }
    ownOptions[token.name] = token.value ?? true;
    ownArgs.add(token.index);
    if (token.value !== undefined && !token.inlineValue) {
      ownArgs.add(token.index + 1);
    }
  }
}
const cypressArgs = process.argv.slice(2).filter((_, index) => !ownArgs.has(index));

// onlyGroup is null when every group runs.
const [onlyGroup, groupCount, ...rest] = ownOptions.group
  ? ownOptions.group.split('/').map(Number)
  : [null, Number(ownOptions.groups ?? DEFAULT_GROUPS)];
const isGroup = (number) => Number.isInteger(number) && number >= 1 && number <= groupCount;
if (!isGroup(groupCount) || (onlyGroup !== null && !isGroup(onlyGroup)) || rest.length > 0) {
  fail('Use --groups <number> or --group <number>/<groups>, e.g. --group 2/6');
}
if (onlyGroup !== null && ownOptions['update-timings']) {
  fail('--update-timings needs the whole suite, so it cannot be used with --group');
}

/** Longest spec first, each into the group with the least to do. */
function makeGroups(specs, timings, count) {
  const seconds = (spec) => timings[spec] ?? UNKNOWN_SPEC;
  const groups = Array.from({ length: count }, () => ({ specs: [], seconds: 0 }));
  for (const spec of specs.toSorted((a, b) => seconds(b) - seconds(a) || a.localeCompare(b))) {
    const group = groups.reduce((least, g) => (g.seconds < least.seconds ? g : least));
    group.specs.push(spec);
    group.seconds += seconds(spec) + SPEC_STARTUP;
  }
  return groups;
}

/** Run one group. `live` shows Cypress's output as it comes, otherwise only when the group is done. */
function runGroup(group, number, live) {
  const env = {
    ...process.env,
    // Cypress empties these folders when it starts, so groups must not share them.
    CYPRESS_SCREENSHOTS_FOLDER: `cypress/screenshots/group-${number}`,
    CYPRESS_DOWNLOADS_FOLDER: `cypress/downloads/group-${number}`,
  };
  delete env.ELECTRON_RUN_AS_NODE; // set in some editors' terminals; Cypress can't start with it
  const files = group.specs.map((spec) => `cypress/e2e/${spec}`).join(',');
  const args = [`${root}node_modules/cypress/bin/cypress`, 'run', '--spec', files, ...cypressArgs];

  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = ''; // everything, to show when the group fails
    let stdout = ''; // for the results table, which a browser warning on stderr could land inside
    const collect = (stream, target) => {
      stream.setEncoding('utf8');
      stream.on('data', (text) => {
        output += text;
        if (stream === child.stdout) {
          stdout += text;
        }
        if (live) {
          target.write(text);
        }
      });
    };
    collect(child.stdout, process.stdout);
    collect(child.stderr, process.stderr);
    child.on('error', (error) => {
      output += `${error}\n`;
    });
    child.on('close', (code) => {
      const summary = stdout.slice(Math.max(stdout.lastIndexOf('(Run Finished)'), 0));
      const durations = readDurations(summary);
      // A spec that isn't in the results didn't run, whatever Cypress's exit code says.
      const missing = group.specs.filter((spec) => !(spec in durations));
      const passed = code === 0 && missing.length === 0;
      if (!live) {
        console.log(`\nGroup ${number} ${passed ? 'passed' : 'FAILED'}`);
        console.log(passed ? summary : output);
      }
      if (missing.length > 0) {
        console.log(`Group ${number}: no result for ${missing.join(', ')}`);
      }
      resolve({ passed, durations });
    });
  });
}

/** Seconds per spec, from the table Cypress prints at the end: "✔  edit.cy.ts   01:23". */
function readDurations(table) {
  const durations = {};
  const row = /[✔✖]\s+(\S+\.cy\.[jt]sx?)\s+(?:(?:(\d+):)?(\d+):(\d+)|(\d+)ms)/g;
  for (const [, spec, hours, minutes, seconds] of stripVTControlCharacters(table).matchAll(row)) {
    durations[spec] = Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
  }
  return durations;
}

// The same files Cypress picks by default: cypress/e2e/**/*.cy.{js,jsx,ts,tsx}
const specs = readdirSync(`${root}cypress/e2e`, { recursive: true }).filter((file) =>
  /\.cy\.[jt]sx?$/.test(file),
);
const groups = makeGroups(specs, JSON.parse(readFileSync(timingsPath, 'utf8')), groupCount)
  .map((group, index) => ({ ...group, number: index + 1 }))
  .filter((group) => group.specs.length > 0 && (onlyGroup === null || group.number === onlyGroup));

for (const group of groups) {
  console.log(
    `Group ${group.number}, about ${Math.round(group.seconds)}s: ${group.specs.join(' ')}`,
  );
}

if (onlyGroup === null) {
  // Old failures of a run with more groups would otherwise stay behind.
  const folder = `${root}cypress/screenshots`;
  for (const name of existsSync(folder) ? readdirSync(folder) : []) {
    if (/^group-\d+$/.test(name)) {
      rmSync(`${folder}/${name}`, { recursive: true });
    }
  }
}

const started = Date.now();
const results = await Promise.all(
  groups.map((group) => runGroup(group, group.number, onlyGroup !== null)),
);
const passed = results.every((result) => result.passed);
const durations = Object.assign({}, ...results.map((result) => result.durations));
console.log(
  `${passed ? 'All groups passed' : 'FAILED'} in ${Math.round((Date.now() - started) / 1000)}s`,
);

for (const [spec, seconds] of Object.entries(durations)) {
  if (seconds <= SPEC_LIMIT) {
    continue;
  }
  const message = `${spec} took ${seconds}s, over the ${SPEC_LIMIT}s limit for one spec file. Split it by topic.`;
  console.log(
    process.env.GITHUB_ACTIONS
      ? `::warning file=cypress/e2e/${spec}::${message}`
      : `Warning: ${message}`,
  );
}

if (ownOptions['update-timings']) {
  if (!passed) {
    fail('Timings not saved: some specs failed');
  }
  const sorted = Object.fromEntries(
    Object.entries(durations).sort(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(timingsPath, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log('Saved cypress/timings.json');
}

process.exitCode = passed ? 0 : 1;
