"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const { fetchApi } = require("@libs/fetch");
const { load: loadCheerio } = require("cheerio");
const { NovelStatus } = require("@libs/novelStatus");
const {
  PluginError,
  assertNoChallenge,
  checkResponse,
  createPluginError,
} = require("@libs/pluginError");

// Plugin LNReader untuk halaman publik czbooks.net (小說狂人).
// Versi JavaScript siap unduh dari sumber TypeScript
// plugins/chinese/czbooks.ts, mengikuti kontrak resmi
// lnreader-plugins. Hanya membaca halaman publik; tidak melewati
// login, paywall, atau captcha.
class CzbooksPlugin {
  constructor() {
    this.id = "czbooks";
    this.name = "Czbooks 小說狂人";
    this.icon = "src/cn/czbooks/icon.png";
    this.site = "https://czbooks.net";
    this.version = "1.0.0";
    this.imageRequestInit = {
      headers: { Referer: "https://czbooks.net/" },
    };
    this.resolveUrl = (path) => new URL(path, `${this.site}/`).href;
  }

  toPath(href) {
    const url = new URL(href, `${this.site}/`);
    return url.pathname + url.search;
  }

  toAbsolute(href) {
    if (!href) return undefined;
    return new URL(href, `${this.site}/`).href;
  }

  async fetchPage(path) {
    const url = this.resolveUrl(path);
    const res = checkResponse(
      await fetchApi(url, { headers: { Referer: `${this.site}/` } }),
    );
    const html = await res.text();
    assertNoChallenge(html, url, res.url);
    return loadCheerio(html);
  }

  readListing($) {
    const novels = [];
    const seenPaths = new Set();

    $(".novel-item").each((_, element) => {
      const item = $(element);
      const titleElement = item.find(".novel-item-title").first();
      const linkElement = titleElement.is("a")
        ? titleElement
        : item.find("a[href*='/n/']").first();
      const href =
        linkElement.attr("href") || item.find("a").first().attr("href");
      const name = (titleElement.text() || linkElement.text())
        .replace(/\s+/g, " ")
        .trim();
      if (!href || !name) return;

      const path = this.toPath(href);
      if (!/^\/n\/[^/]+\/?$/.test(path) || seenPaths.has(path)) return;
      seenPaths.add(path);

      const coverSource =
        item.find(".novel-item-thumbnail img").first().attr("src") ||
        item.find("img").first().attr("src");
      novels.push({ name, path, cover: this.toAbsolute(coverSource) });
    });

    return novels;
  }

  async popularNovels(pageNo, options) {
    void options;
    const $ = await this.fetchPage(`/c/xuanhuan/${pageNo}`);
    return this.readListing($);
  }

  async searchNovels(searchTerm, pageNo) {
    const term = encodeURIComponent(searchTerm.trim());
    if (!term) return [];
    const $ = await this.fetchPage(`/s/${term}/${pageNo}`);
    return this.readListing($);
  }

  async parseNovel(novelPath) {
    const $ = await this.fetchPage(novelPath);
    const detail = $(".novel-detail").first();

    const name = detail
      .find(".title")
      .first()
      .text()
      .replace(/[《》]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!name) {
      throw createPluginError(PluginError.NovelNotFound, {
        message: "Czbooks: judul novel tidak ditemukan di halaman detail.",
      });
    }

    const author =
      detail.find(".author a").first().text().trim() ||
      detail
        .find(".author")
        .first()
        .text()
        .replace(/作者\s*[:：]?/, "")
        .trim() ||
      undefined;
    const cover = this.toAbsolute(
      $(".thumbnail img").first().attr("src") ||
        detail.find("img").first().attr("src"),
    );
    const summary =
      detail.find(".description").first().text().trim() || undefined;

    const stateText = detail.find(".state").first().text();
    let status = NovelStatus.Unknown;
    if (/已完結|已完结|完結|完结/.test(stateText)) {
      status = NovelStatus.Completed;
    } else if (/連載中|连载中|連載|连载/.test(stateText)) {
      status = NovelStatus.Ongoing;
    }

    const genreNames = [];
    detail.find(".state a[href*='/c/']").each((_, element) => {
      const genre = $(element).text().trim();
      if (genre && !genreNames.includes(genre)) genreNames.push(genre);
    });

    const chapters = [];
    const seenChapters = new Set();
    $("#chapter-list li > a").each((_, element) => {
      const chapterName = $(element).text().replace(/\s+/g, " ").trim();
      const href = $(element).attr("href");
      if (!chapterName || !href) return;
      const path = this.toPath(href);
      if (seenChapters.has(path)) return;
      seenChapters.add(path);
      chapters.push({
        name: chapterName,
        path,
        chapterNumber: chapters.length + 1,
      });
    });

    return {
      path: novelPath,
      name,
      cover,
      author,
      summary,
      status,
      genres: genreNames.length ? genreNames.join(", ") : undefined,
      chapters,
    };
  }

  async parseChapter(chapterPath) {
    const $ = await this.fetchPage(chapterPath);
    const content = $(".content").first();
    content
      .find("script, style, iframe, form, ins, .ads, .advertisement")
      .remove();
    const html = (content.html() || "").trim();
    if (!html) {
      throw createPluginError(PluginError.EmptyContent, {
        message: "Czbooks: isi bab tidak ditemukan.",
      });
    }
    return html;
  }
}

exports.default = new CzbooksPlugin();
