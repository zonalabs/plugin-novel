# Plugin Novel

Repository plugin [LNReader](https://github.com/LNReader/lnreader) milik Zona Labs.
Plugin ditulis mengikuti dokumentasi resmi
[lnreader-plugins](https://github.com/LNReader/lnreader-plugins/blob/master/docs/docs.md)
dan [quickstart](https://github.com/LNReader/lnreader-plugins/blob/master/docs/quickstart.md).

## URL repository untuk LNReader

Tempel URL manifest ini di aplikasi LNReader:

```text
https://raw.githubusercontent.com/zonalabs/plugin-novel/main/lnreader/plugins.min.json
```

## Plugin tersedia

| Plugin | Situs | Isi |
| --- | --- | --- |
| Czbooks 小說狂人 | https://czbooks.net/ | Katalog, pencarian, detail, dan bab publik |
| FenriRealm | https://fenrirealm.com/ | Katalog, pencarian, detail, dan bab publik |

Bahasa manifest ditulis `Bahasa Indonesia` agar plugin tidak tersembunyi filter
bahasa di aplikasi, walaupun isi Czbooks berbahasa Mandarin dan FenriRealm
berbahasa Inggris.

## Cara pasang singkat

1. Buka LNReader, masuk **Settings → Repositories** (atau **Repos**).
2. Tempel URL manifest di atas, simpan, lalu refresh daftar plugin.
3. Masuk **Browse**, cari **Czbooks** atau **FenriRealm**, lalu pasang.

Detailnya ada di [`lnreader/README.md`](lnreader/README.md).

## Struktur

```text
lnreader/
├── plugins/            # sumber TypeScript per folder bahasa
│   ├── chinese/czbooks.ts
│   └── english/fenrirealm.ts
├── .js/src/plugins/    # JavaScript siap unduh LNReader
├── plugins.min.json    # manifest yang dibaca aplikasi
├── .dist/plugins.min.json
├── repo.config.json    # konfigurasi pembuat manifest
└── scripts/build-manifest.mjs
```

Plugin hanya membaca halaman publik. Plugin tidak melewati login, paywall,
atau captcha/verifikasi manusia; bila situs menampilkan verifikasi, plugin
melaporkan error dan bab dibuka di situs resmi. Hormati hak cipta dan syarat
layanan situs sumber.
