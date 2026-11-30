const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Drizzle 마이그레이션(.sql)을 import 할 수 있게 한다 (babel inline-import와 짝)
config.resolver.sourceExts.push('sql');

module.exports = withNativeWind(config, { input: './src/ui/global.css' });
