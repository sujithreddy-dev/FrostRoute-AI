import {build} from 'esbuild'

// Ship a single ESM handler with the SDK, shared algorithms and JSON map data.
await build({
  entryPoints:['src/lambda.js'],outfile:'artifact/index.mjs',bundle:true,
  platform:'node',format:'esm',target:'node22',legalComments:'eof',
  banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}
})
