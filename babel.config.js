module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Drizzle 마이그레이션(.sql)을 문자열로 번들에 넣는다
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
