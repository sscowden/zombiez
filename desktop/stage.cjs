const { copyFileSync } = require('node:fs')
const { join } = require('node:path')
copyFileSync(join(__dirname, '..', 'Lastlight.html'), join(__dirname, 'Lastlight.html'))
