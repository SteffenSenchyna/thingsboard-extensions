/*
 * The bundle's chunk loader: put before the entry's System.register by the build (patches/ng-packagr+*.patch, rollup.js), so it
 * runs as ThingsBoard evaluates the entry — before SystemJS loads the entry's chunks. ThingsBoard's SystemJS set-up
 * (ui-ngx modules-map.ts) can't load a chunk on its own:
 * - its `resolve` ignores the importing module, so a chunk's relative name ("./thingsboard-extension-widgets-core-x.js") would
 *   resolve against the page: here a relative name resolves against the module importing it (the entry's resource URL,
 *   /api/resource/js_module/tenant/…, or the dev server's /static/widgets/…);
 * - its `fetch` sends the session token only for the module ThingsBoard itself imports: here a fetch of a JS module resource
 *   without one gets the session's (`jwt_token`, as ThingsBoard's AuthService keeps it).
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
  proto.resolve = function (id, parentUrl) {
    if (parentUrl && /^\.\.?\//.test(id)) {
      return new URL(id, new URL(parentUrl, location.href)).href;
    }
    return resolve.apply(this, arguments);
  };
  if (fetchModule) {
    proto.fetch = function (url, options) {
      options = options || {};
      var headers = options.headers || {};
      if (jsModuleResource.test(url) && !headers["X-Authorization"]) {
        var token = localStorage.getItem("jwt_token");
        if (token) {
          options.headers = Object.assign({}, headers, { "X-Authorization": "Bearer " + token });
        }
      }
      return fetchModule.call(this, url, options);
    };
  }
})(typeof System !== "undefined" ? System : undefined);
