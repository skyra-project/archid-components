#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { parseArgs } from 'node:util';
import { watchTypes, writeTypes, type WriteTypesResult } from './lib/generate.js';

const Help = `Usage: i18next-type-generator [options] [source] [destination]

Generates a declaration file that types i18next's keys, values and interpolation arguments from a locale's JSON files.

Arguments:
  source                    The locale directory to read (default: "src/locales/en-US")
  destination               The declaration file to write (default: "src/@types/i18next.d.ts")

Options:
  -c, --check               Exit with code 1 if the destination is out of date, without writing it
  -w, --watch               Regenerate whenever the source changes
  -d, --default-namespace <namespace>
                            Set i18next's defaultNS to this namespace, for applications (default: none)
  -i, --indentation <value> "tabs" or a number of spaces (default: "tabs")
  -f, --format <command>    Format the output with a command that gets the file's path appended and rewrites it in
                            place, such as "oxfmt" or "prettier --write" (default: none)
      --cwd <directory>     The directory relative paths are resolved from (default: the current one)
  -q, --quiet               Only print errors, muting the format command's stdout
  -v, --version             Print the version
  -h, --help                Print this help
`;

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		check: { type: 'boolean', short: 'c' },
		watch: { type: 'boolean', short: 'w' },
		'default-namespace': { type: 'string', short: 'd' },
		indentation: { type: 'string', short: 'i' },
		format: { type: 'string', short: 'f' },
		cwd: { type: 'string' },
		quiet: { type: 'boolean', short: 'q' },
		version: { type: 'boolean', short: 'v' },
		help: { type: 'boolean', short: 'h' }
	}
});

if (values.help) {
	console.log(Help);
	process.exit(0);
}

if (values.version) {
	const packageJson = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
	console.log(packageJson.version);
	process.exit(0);
}

if (positionals.length > 2) fail(`Expected at most 2 arguments, got ${positionals.length}`);
if (values.check && values.watch) fail('--check and --watch cannot be used together');

const options = {
	source: positionals[0],
	destination: positionals[1],
	cwd: values.cwd,
	defaultNamespace: values['default-namespace'],
	indentation: parseIndentation(values.indentation),
	format: values.format,
	quiet: values.quiet
};

const display = (result: WriteTypesResult) => relative(process.cwd(), result.destination) || result.destination;

if (values.watch) {
	watchTypes({
		...options,
		onWrite: (result) => {
			if (!values.quiet && result.changed) console.log(`Wrote ${display(result)}`);
		},
		onError: (error) => console.error(error instanceof Error ? error.message : error)
	});
} else {
	try {
		const result = await writeTypes({ ...options, check: values.check });
		if (values.check) {
			if (result.changed) fail(`${display(result)} is out of date, run i18next-type-generator to update it`, 1);
			if (!values.quiet) console.log(`${display(result)} is up to date`);
		} else if (!values.quiet) {
			console.log(result.changed ? `Wrote ${display(result)}` : `${display(result)} is up to date`);
		}
	} catch (error) {
		fail(error instanceof Error ? error.message : String(error));
	}
}

function parseIndentation(value: string | undefined): string | number | undefined {
	if (value === undefined) return undefined;
	if (value === 'tabs') return '\t';

	const spaces = Number(value);
	if (!Number.isInteger(spaces) || spaces < 0) fail('The indentation must be "tabs" or a number of spaces');
	return spaces;
}

function fail(message: string, code = 2): never {
	console.error(message);
	process.exit(code);
}
