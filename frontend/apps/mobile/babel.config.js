// Expo's own preset, and nothing else: there is no custom transform here.
module.exports = function babelConfig(api) {
  api.cache(true);
  return { presets: ["babel-preset-expo"] };
};
