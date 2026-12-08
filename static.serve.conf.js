/*
 * Copyright © 2023 ThingsBoard, Inc.
 */
const STATIC_SERVE_CONFIG = {
  "/static/widgets/thingsboard-extension-widgets.js": {
    target: "dist/widget-extension/system/thingsboard-extension-widgets.js",
  },
  "/static/widgets/thingsboard-extension-widgets.js.map": {
    target: `dist/widget-extension/system/thingsboard-extension-widgets.js.map`,
  },
  // The bundle's chunks (the core the entry imports, each app's): the entry imports them by name, relative to its own URL.
  "/static/widgets/thingsboard-extension-widgets-*": {
    target: "dist/widget-extension/system/thingsboard-extension-widgets-",
  },
};

module.exports = STATIC_SERVE_CONFIG;
