#!/bin/zsh
set -eu
cd "${0:A:h}"
npm run build
if [[ -s proof/server.pid ]]; then
 pid=$(cat proof/server.pid)
 if [[ "$(ps -p "$pid" -o command= || true)" == "$(command -v node) $PWD/serve.mjs" ]]; then kill "$pid"; fi
fi
node launch.mjs
for attempt in {1..30}; do
 if grep -q http proof/server.log && curl -fsS "$(cat proof/url.txt)" >/dev/null; then cat proof/server.log; exit 0; fi
 sleep .2
done
cat proof/server.log
exit 1
