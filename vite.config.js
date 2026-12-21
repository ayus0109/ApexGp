import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'
const packages = [
  'three',
  '@fontsource-variable/inter',
  '@fontsource/anton',
  '@fontsource/barlow-condensed',
  '@fontsource/racing-sans-one',
]
const notices = packages
  .map(
    (name) =>
      name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'),
  )
  .join('\n\n')
const credits = {
  name: 'embed-licenses',
  transformIndexHtml(html) {
    return html.replace(
      '</body>',
      () =>
        '<script type="text/plain" id="licenses">' +
        notices +
        '</script></body>',
    )
  },
}
export default defineConfig({
  plugins: [credits, viteSingleFile()],
  build: { target: 'es2022' },
})
