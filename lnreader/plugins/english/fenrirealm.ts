import { fetchApi } from '@libs/fetch';
import { Plugin } from '@/types/plugin';
import { load as loadCheerio } from 'cheerio';
import { NovelStatus } from '@libs/novelStatus';
import {
  PluginError,
  assertNoChallenge,
  checkResponse,
  createPluginError,
} from '@libs/pluginError';

// Plugin LNReader untuk halaman publik fenrirealm.com (Fenrir Realm).
// Ditulis mengikuti kontrak resmi lnreader-plugins (docs/docs.md).
// Pola URL situs: katalog /series, seri /series/<slug>, bab
// /series/<slug>/<nomor> (kadang ada segmen volume di tengah).
// Situs ini kadang menampilkan verifikasi akses manusia; plugin
// melaporkan error captcha dan TIDAK mencoba melewatinya.
class FenriRealmPlugin implements Plugin.PluginBase {
  id = 'fenrirealm';
  name = 'FenriRealm';
  icon = 'src/en/fenrirealm/icon.png';
  site = 'https://fenrirealm.com';
  version = '1.0.0';
  imageRequestInit: Plugin.ImageRequestInit = {
    headers: { Referer: 'https://fenrirealm.com/' },
  };

  resolveUrl = (path: string): string => new URL(path, `${this.site}/`).href;

  private toPath(href: string): string {
    const url = new URL(href, `${this.site}/`);
    return url.pathname + url.search;
  }

  private toAbsolute(href?: string): string | undefined {
    if (!href) return undefined;
    return new URL(href, `${this.site}/`).href;
  }

  private assertReadable(html: string, url: string): void {
    const lowered = html.toLowerCase();
    const challengeMarkers = [
      'verifying access',
      'verify you are human',
      'checking your browser',
      'just a moment',
      'cf-challenge',
      'turnstile',
      'captcha',
    ];
    if (challengeMarkers.some(marker => lowered.includes(marker))) {
      throw createPluginError(PluginError.Captcha, {
        status: 403,
        url,
        message:
          'FenriRealm meminta verifikasi akses. Buka bab ini di situs resmi ' +
          'atau coba lagi nanti; plugin tidak melewati verifikasi.',
      });
    }
  }

  private async fetchPage(path: string) {
    const url = this.resolveUrl(path);
    const res = checkResponse(
      await fetchApi(url, { headers: { Referer: `${this.site}/` } }),
    );
    const html = await res.text();
    assertNoChallenge(html, url, res.url);
    this.assertReadable(html, url);
    return loadCheerio(html);
  }

  // Tautan seri berbentuk /series/<slug> persis satu segmen setelah
  // /series/. Tautan bab punya segmen tambahan, jadi disaring keluar.
  private seriesSlug(path: string): string | undefined {
    const match = path.match(/^\/series\/([^/?#]+)\/?$/);
    return match ? match[1] : undefined;
  }

  private readListing(
    $: ReturnType<typeof loadCheerio>,
  ): Plugin.NovelItem[] {
    const novels: Plugin.NovelItem[] = [];
    const seenPaths = new Set<string>();

    $("a[href*='/series/']").each((_, element) => {
      const link = $(element);
      const href = link.attr('href');
      if (!href) return;
      const path = this.toPath(href);
      if (!this.seriesSlug(path) || seenPaths.has(path)) return;

      const card = link.closest('article, li, div');
      const headingText = link
        .find('h1, h2, h3, h4')
        .first()
        .text()
        .replace(/\s+/g, ' ')
        .trim();
      const imageAlt = link.find('img').first().attr('alt')?.trim();
      const linkText = link.text().replace(/\s+/g, ' ').trim();
      const name = headingText || imageAlt || linkText;
      // Lewati tautan navigasi/kartu tanpa judul yang masuk akal.
      if (!name || name.length < 2 || /^(read now|home|browse)$/i.test(name)) {
        return;
      }
      seenPaths.add(path);

      const coverSource =
        link.find('img').first().attr('src') ||
        card.find('img').first().attr('src');
      novels.push({ name, path, cover: this.toAbsolute(coverSource) });
    });

    return novels;
  }

  async popularNovels(
    pageNo: number,
    options: Plugin.PopularNovelsOptions<Record<string, never>>,
  ): Promise<Plugin.NovelItem[]> {
    void options;
    const query = pageNo > 1 ? `?page=${pageNo}` : '';
    const $ = await this.fetchPage(`/series${query}`);
    return this.readListing($);
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const term = searchTerm.trim();
    if (!term) return [];
    const params = new URLSearchParams({ search: term });
    if (pageNo > 1) params.set('page', String(pageNo));
    const $ = await this.fetchPage(`/series?${params.toString()}`);
    const results = this.readListing($);
    // Bila endpoint pencarian tidak menyaring di server, saring judul
    // secara lokal agar hasil tetap relevan.
    const needle = term.toLowerCase();
    const filtered = results.filter(novel =>
      novel.name.toLowerCase().includes(needle),
    );
    return filtered.length ? filtered : results;
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const $ = await this.fetchPage(novelPath);
    const slug = this.seriesSlug(this.toPath(novelPath));

    const name =
      $('h1').first().text().replace(/\s+/g, ' ').trim() ||
      $('meta[property="og:title"]').attr('content')?.trim() ||
      '';
    if (!name) {
      throw createPluginError(PluginError.NovelNotFound, {
        message: 'FenriRealm: judul seri tidak ditemukan di halaman detail.',
      });
    }

    const author =
      $('a[href*="/author"], .author, [class*="author"]')
        .first()
        .text()
        .replace(/^by\s+/i, '')
        .trim() || undefined;
    const cover = this.toAbsolute(
      $('meta[property="og:image"]').attr('content') ||
        $('main img, article img').first().attr('src'),
    );
    const summary =
      $('meta[property="og:description"]').attr('content')?.trim() ||
      $('main p, article p').first().text().trim() ||
      undefined;

    const pageText = $('body').text();
    let status: NovelStatus = NovelStatus.Unknown;
    if (/\bcompleted\b/i.test(pageText)) {
      status = NovelStatus.Completed;
    } else if (/\bongoing\b/i.test(pageText)) {
      status = NovelStatus.Ongoing;
    }

    const genreNames: string[] = [];
    $("a[href*='genre'], a[href*='tag']").each((_, element) => {
      const genre = $(element).text().replace(/^#/, '').trim();
      if (genre && genre.length <= 40 && !genreNames.includes(genre)) {
        genreNames.push(genre);
      }
    });

    // Daftar bab: tautan di bawah seri yang sama dengan segmen
    // tambahan, mis. /series/<slug>/12 atau
    // /series/<slug>/vol4-part2/742.
    const chapters: Plugin.ChapterItem[] = [];
    const seenChapters = new Set<string>();
    $("a[href*='/series/']").each((_, element) => {
      const href = $(element).attr('href');
      if (!href) return;
      const path = this.toPath(href);
      const segments = path.split('/').filter(Boolean);
      if (segments[0] !== 'series' || segments.length < 3) return;
      if (slug && segments[1] !== slug) return;
      if (seenChapters.has(path)) return;

      const lastSegment = segments[segments.length - 1];
      const numberMatch = lastSegment.match(/(\d+(?:\.\d+)?)/);
      const label = $(element).text().replace(/\s+/g, ' ').trim();
      const chapterNumber = numberMatch
        ? Number.parseFloat(numberMatch[1])
        : undefined;
      const chapterName =
        label && label.length <= 120
          ? label
          : chapterNumber !== undefined
            ? `Chapter ${chapterNumber}`
            : lastSegment;
      seenChapters.add(path);
      chapters.push({ name: chapterName, path, chapterNumber });
    });

    chapters.sort((a, b) => {
      if (a.chapterNumber === undefined) return 1;
      if (b.chapterNumber === undefined) return -1;
      return a.chapterNumber - b.chapterNumber;
    });

    return {
      path: novelPath,
      name,
      cover,
      author,
      summary,
      status,
      genres: genreNames.length ? genreNames.join(', ') : undefined,
      chapters,
    };
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const $ = await this.fetchPage(chapterPath);
    $('script, style, iframe, form, ins, nav, header, footer').remove();

    const candidates = [
      'article',
      'main',
      '[class*="chapter-content"]',
      '[class*="content"]',
      'body',
    ];
    for (const selector of candidates) {
      const node = $(selector).first();
      const paragraphs = node
        .find('p')
        .map((_, element) => $(element).text().trim())
        .get()
        .filter(text => text.length > 0);
      const joinedLength = paragraphs.join(' ').length;
      if (paragraphs.length >= 3 && joinedLength >= 300) {
        return paragraphs
          .map(text => `<p>${$('<div>').text(text).html()}</p>`)
          .join('\n');
      }
    }

    throw createPluginError(PluginError.EmptyContent, {
      message:
        'FenriRealm: isi bab tidak terbaca dari halaman publik. ' +
        'Buka bab ini di situs resmi.',
    });
  }
}

export default new FenriRealmPlugin();
