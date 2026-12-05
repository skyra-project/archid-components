// A formatter for the tests: indents with two spaces instead of tabs, rewriting the file given last in place.
import { readFile, writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
if (args.includes('--fail')) {
	console.error('Cannot format this file');
	process.exit(3);
}

const file = args.at(-1);
await writeFile(file, (await readFile(file, 'utf8')).replaceAll('\t', '  '));
console.log(`Formatted ${file}`);
