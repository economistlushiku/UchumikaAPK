#!/bin/sh
# Builds dist/Uchumika-Setup.exe and dist/Uchumika-Portable.exe on Linux (needs makensis) or in GitHub Actions.
# Same method as Uchumika Simulation: bundled node.exe + a small local server + an Edge/Chrome app window.
set -e
cd "$(dirname "$0")"
VERSION=$(node -p "require('../package.json').version")
rm -rf stage && mkdir -p stage/node stage/app ../dist
if [ ! -f node.exe ]; then npm pack node-win-x64@22.23.5 >/dev/null && tar xzf node-win-x64-22.23.5.tgz && mv package/bin/node.exe node.exe && rm -rf package node-win-x64-22.23.5.tgz; fi
cp node.exe stage/node/node.exe
cp uchumika.ico stage/uchumika.ico
cp -r ../www stage/app/www
cp launcher.js desk.ps1 start.vbs stage/app/
cp uchumika.ico stage/app/uchumika.ico
node -e "require('fs').writeFileSync('stage/app/package.json', JSON.stringify({name:'uchumika-windows',version:'$VERSION',private:true}))"
makensis -V2 -DVERSION=$VERSION installer.nsi
makensis -V2 -DVERSION=$VERSION portable.nsi
