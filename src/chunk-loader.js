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
          return new Response(source, { status: 200, headers: { "Content-Type": "application/javascript" } });
        }, fallback);
      }, fallback);
    };
  }
})(typeof System !== "undefined" ? System : undefined);
