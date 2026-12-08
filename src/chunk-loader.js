/*
 * The bundle's chunk loader: put before the entry's System.register by the build (patches/ng-packagr+*.patch, rollup.js), so it
 * runs as ThingsBoard evaluates the entry — before SystemJS loads the entry's chunks. ThingsBoard's SystemJS set-up
 * (ui-ngx modules-map.ts) can't load a chunk on its own:
 * - its `resolve` ignores the importing module, so a chunk's relative name ("./thingsboard-extension-widgets-core-x.js") would
 *   resolve against the page: here a relative name resolves against the module importing it (the entry's resource URL,
 *   /api/resource/js_module/tenant/…, or the dev server's /static/widgets/…);
 * - its `fetch` sends the session token only for the module ThingsBoard itself imports: here a fetch of a JS module resource
 *   without one gets the session's (`jwt_token`, as ThingsBoard's AuthService keeps it).
 * And ThingsBoard sends a resource uncompressed (its Tomcat never compresses a response with a strong ETag): ~4 times the bytes,
 * what a phone on a cellular network waits for. So each uploaded chunk also has a gzipped copy (`<chunk>.js.gz`,
 * install.js / scripts/load-extensions.py): where the browser can unzip a stream (`DecompressionStream`), a chunk resource is
 * read from its copy and unzipped here; a copy that isn't there (or won't unzip) falls back to the chunk itself.
 * Once a page (idempotent), plain ES5: it isn't compiled.
 */
(function (system) {
  var proto = system && system.constructor && system.constructor.prototype;
  if (!proto || proto.__tbExtChunkLoader) {
    return;
  }
  proto.__tbExtChunkLoader = true;
  var resolve = proto.resolve;
  var fetchModule = proto.fetch;
  var jsModuleResource = /\/api\/resource\/js_module\//;
  var gzipped = /\.js\.gz$/;
  var canUnzip = typeof DecompressionStream === "function" && typeof Response === "function";

  // The icons' font, which every dashboard draws with (components/shared/cdn-loader.ts: ICON_FONT_CSS, and its link's id, so
  // loadIconFont() finds it there): ~0.5 MB from Google Fonts. Asked for only once a dashboard runs, it comes in after the page
  // shows, the icons blank till then. So the entry connects to its two hosts as it loads, and the font is fetched once the
  // first chunk is in: while the browser compiles it, when the network has nothing else to do.
  var ICON_FONT_ID = "tb-ext-material-symbols-rounded";
  var ICON_FONT_CSS = "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0";
  var iconFontAsked = false;
  var preconnect = function (href, crossOrigin) {
    var link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    if (crossOrigin) {
      link.crossOrigin = "anonymous";
    }
    document.head.appendChild(link);
  };
  var fetchIconFont = function () {
    if (iconFontAsked) {
      return;
    }
    iconFontAsked = true;
    try {
      if (document.getElementById(ICON_FONT_ID)) {
        return;
      }
      var link = document.createElement("link");
      link.id = ICON_FONT_ID;
      link.rel = "stylesheet";
      link.href = ICON_FONT_CSS;
      link.onload = function () {
        if (document.fonts && document.fonts.load) {
          document.fonts.load('24px "Material Symbols Rounded"', "home").catch(function () {});
        }
      };
      document.head.appendChild(link);
    } catch (e) {}
  };
  try {
    if (!document.getElementById(ICON_FONT_ID)) {
      preconnect("https://fonts.googleapis.com", false);
      preconnect("https://fonts.gstatic.com", true);
    }
  } catch (e) {}

  proto.resolve = function (id, parentUrl) {
    if (parentUrl && /^\.\.?\//.test(id)) {
      var url = new URL(id, new URL(parentUrl, location.href)).href;
      // A chunk resource (ThingsBoard's, not the dev server's): its gzipped copy.
      return canUnzip && jsModuleResource.test(url) && /\.js$/.test(url) ? url + ".gz" : url;
    }
    return resolve.apply(this, arguments);
  };

  if (fetchModule) {
    var withToken = function (url, options) {
      options = options || {};
      var headers = options.headers || {};
      if (jsModuleResource.test(url) && !headers["X-Authorization"]) {
        var token = localStorage.getItem("jwt_token");
        if (token) {
          options = Object.assign({}, options, { headers: Object.assign({}, headers, { "X-Authorization": "Bearer " + token }) });
        }
      }
      return options;
    };
    proto.fetch = function (url, options) {
      var loader = this;
      if (!gzipped.test(url)) {
        return fetchModule.call(loader, url, withToken(url, options));
      }
      var plain = url.slice(0, -3);
      var fallback = function () {
        return fetchModule.call(loader, plain, withToken(plain, options));
      };
      return fetchModule.call(loader, url, withToken(url, options)).then(function (res) {
        if (!res.ok || !res.body) {
          return fallback();
        }
        var unzipped = new Response(res.body.pipeThrough(new DecompressionStream("gzip")));
        // Unzipped whole before SystemJS reads it, so a copy that won't unzip falls back rather than failing the load.
        return unzipped.text().then(function (source) {
          fetchIconFont();
          return new Response(source, { status: 200, headers: { "Content-Type": "application/javascript" } });
        }, fallback);
      }, fallback);
    };
  }
})(typeof System !== "undefined" ? System : undefined);
