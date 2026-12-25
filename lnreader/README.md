# Plugin Novel — LNReader

Repository plugin LNReader **Plugin Novel** milik Zona Labs, ditulis dari awal
mengikuti kontrak resmi
[lnreader-plugins](https://github.com/LNReader/lnreader-plugins/blob/master/docs/docs.md):
sumber TypeScript di `plugins/<bahasa>/`, JavaScript siap unduh di
`.js/src/plugins/<bahasa>/`, dan manifest di `plugins.min.json`.

## URL repository

```text
https://raw.githubusercontent.com/zonalabs/plugin-novel/main/lnreader/plugins.min.json
```

## Cara pasang di LNReader

1. Buka aplikasi LNReader.
2. Masuk **Settings → Repositories** (di sebagian versi namanya **Repos**).
3. Tempel URL manifest di atas, simpan, lalu refresh daftar plugin/sumber.
4. Kembali ke **Browse**, cari **Czbooks** atau **FenriRealm**, lalu pasang.
5. Bila plugin tidak muncul, periksa filter bahasa. Manifest memakai
   `lang: "Bahasa Indonesia"` agar tidak tersembunyi, walaupun isi Czbooks
   berbahasa Mandarin dan FenriRealm berbahasa Inggris.

## Plugin

- **Czbooks 小說狂人** (https://czbooks.net/) — katalog, pencarian, detail,
  dan bab publik.
- **FenriRealm** (https://fenrirealm.com/) — katalog, pencarian, detail, dan
  bab publik. Situs ini kadang menampilkan verifikasi akses; dalam keadaan itu
  plugin melaporkan error captcha dan bab sebaiknya dibuka di situs resmi.

## Catatan

Plugin hanya membaca halaman publik dan tidak melewati login, paywall, atau
captcha/verifikasi manusia. Hormati hak cipta dan syarat layanan situs sumber.

## Pengembangan

- Sumber plugin: `plugins/chinese/czbooks.ts`,
  `plugins/english/fenrirealm.ts`.
- JavaScript hasil penulisan setara kontrak yang sama:
  `.js/src/plugins/chinese/czbooks.js`,
  `.js/src/plugins/english/fenrirealm.js`.
- Setelah mengubah `repo.config.json`, bangun ulang manifest:

```bash
cd lnreader
node scripts/build-manifest.mjs
```

Script itu menulis `plugins.min.json` dan `.dist/plugins.min.json` yang sama.
Naikkan `version` plugin (semver) setiap ada perubahan agar LNReader
menawarkan pembaruan.
