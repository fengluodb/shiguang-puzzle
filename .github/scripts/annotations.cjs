// GitHub exposes check annotations even when a viewer cannot download job logs.
const { relative } = require('node:path');
const escapeText = (value) =>
  String(value).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

module.exports = async function* annotations(events) {
  for await (const { type, data } of events) {
    if (type !== 'test:fail') continue;
    const error = data.details.error.cause ?? data.details.error;
    const file = relative(process.cwd(), data.file || 'tests')
      .replaceAll(',', '%2C')
      .replaceAll(':', '%3A');
    const detail = String(error.stack || error)
      .replace(/\x1b\[[\d;]*m/g, '')
      .slice(0, 2400);
    yield '::error file=' +
      escapeText(file) +
      ',line=' +
      (data.line || 1) +
      '::' +
      escapeText(data.name + '\n' + detail) +
      '\n';
  }
};
