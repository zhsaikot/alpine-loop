set -e
mkdir -p game scratch
esbuild ride.js --banner:js="try{" --footer:js="}catch(error){console.warn(error);window.gameFailed()}" --loader:.mp3=dataurl --bundle --minify --outfile=scratch/app.js
sed "/APP_STYLE/r interface.css" template.html > game/index.html
cat scratch/app.js >> game/index.html
echo '</script></html>' >> game/index.html
echo "<!--" >> game/index.html
cat node_modules/three/LICENSE >> game/index.html
echo "-->" >> game/index.html
