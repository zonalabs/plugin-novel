// Pembuat manifest Plugin Novel.
//
// Membaca repo.config.json di folder lnreader/, lalu menulis manifest
// yang dibaca aplikasi LNReader ke dua tempat yang isinya sama:
//   - plugins.min.json        (URL yang ditempel pengguna)
//   - .dist/plugins.min.json  (konvensi folder dist lnreader-plugins)
//
// Bentuk entri manifest mengikuti dokumentasi resmi lnreader-plugins
// (docs/docs.md, bagian "Repository manifest & install metadata"):
// id, name, site, lang, version, url, iconUrl.
//
// Jalankan dari folder lnreader/:  node scripts/build-manifest.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lnreaderDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = join(lnreaderDir, 'repo.config.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));

const requiredTopLevel = ['username', 'repo', 'branch', 'plugins'];
for (const field of requiredTopLevel) {
  if (!config[field]) {
    throw new Error(`repo.config.json: field "${field}" wajib ada.`);
  }
}
if (!Array.isArray(config.plugins) || config.plugins.length === 0) {
  throw new Error('repo.config.json: "plugins" harus array berisi plugin.');
}

const rawBase =
  `https://raw.githubusercontent.com/${config.username}/` +
  `${config.repo}/${config.branch}`;

const requiredPluginFields = ['id', 'name', 'site', 'lang', 'version', 'file'];
const seenIds = new Set();

const manifest = config.plugins.map(plugin => {
  for (const field of requiredPluginFields) {
    if (!plugin[field]) {
      throw new Error(
        `repo.config.json: plugin "${plugin.id ?? '?'}": ` +
          `field "${field}" wajib ada.`,
      );
    }
  }
  if (seenIds.has(plugin.id)) {
    throw new Error(`repo.config.json: id plugin duplikat "${plugin.id}".`);
  }
  seenIds.add(plugin.id);
  if (!/^\d+\.\d+\.\d+$/.test(plugin.version)) {
    throw new Error(
      `repo.config.json: plugin "${plugin.id}": version harus semver ` +
        `x.y.z, bukan "${plugin.version}".`,
    );
  }

  const entry = {
    id: plugin.id,
    name: plugin.name,
    site: plugin.site,
    lang: plugin.lang,
    version: plugin.version,
    url: `${rawBase}/${plugin.file}`,
  };
  // iconUrl wajib ada di manifest menurut dokumentasi resmi; pakai
  // iconUrl eksplisit dari konfigurasi, atau turunkan dari path icon.
  entry.iconUrl =
    plugin.iconUrl ||
    (plugin.icon ? `${rawBase}/lnreader/public/static/${plugin.icon}` : '');
  if (!entry.iconUrl) {
    throw new Error(
      `repo.config.json: plugin "${plugin.id}": isi "iconUrl" atau "icon".`,
    );
  }
  return entry;
});

const manifestJson = JSON.stringify(manifest);
const outputs = [
  join(lnreaderDir, 'plugins.min.json'),
  join(lnreaderDir, '.dist', 'plugins.min.json'),
];
for (const outputPath of outputs) {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, manifestJson + '\n');
  console.log(`Menulis ${outputPath} (${manifest.length} plugin)`);
}
