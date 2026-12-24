set -e
mkdir -p game scratch
esbuild ride.js --loader:.mp3=dataurl --bundle --minify --outfile=scratch/app.js
cat template.html scratch/app.js > game/index.html
echo '</script></html>' >> game/index.html
echo "<!--" >> game/index.html
cat node_modules/three/LICENSE >> game/index.html
echo "-->" >> game/index.html
