import { defineConfig } from 'vite';
import obfuscator from 'rollup-plugin-obfuscator';

/**
 * Vite production configuration for Aetheria Chronicles
 * - Disables sourcemaps completely to prevent source reconstruction.
 * - Uses medium-strength JS obfuscation tuned specifically for 60 FPS Canvas games
 *   (avoids controlFlowFlattening & deadCodeInjection so hot render/physics loops stay fast).
 */
export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: true
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2020',
    rollupOptions: {
      plugins: [
        obfuscator({
          global: false,
          options: {
            compact: true,
            controlFlowFlattening: false,
            deadCodeInjection: false,
            debugProtection: false,
            disableConsoleOutput: true,
            identifierNamesGenerator: 'hexadecimal',
            log: false,
            numbersToExpressions: false,
            renameGlobals: false,
            selfDefending: false,
            simplify: true,
            splitStrings: true,
            splitStringsChunkLength: 10,
            stringArray: true,
            stringArrayCallsTransform: true,
            stringArrayEncoding: ['base64'],
            stringArrayIndexShift: true,
            stringArrayRotate: true,
            stringArrayShuffle: true,
            stringArrayWrappersCount: 1,
            stringArrayWrappersType: 'variable',
            stringArrayThreshold: 0.55,
            transformObjectKeys: false,
            unicodeEscapeSequence: false
          }
        })
      ]
    }
  }
});
