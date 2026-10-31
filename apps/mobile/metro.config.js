const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// expo-sqlite ships a .wasm file for web. The web build does not use the local
// database, but Metro still has to be able to resolve it.
config.resolver.assetExts.push('wasm');

module.exports = withNativeWind(config, { input: './global.css' });
