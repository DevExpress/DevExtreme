#!/bin/bash
# Temporary, not for merging. Stops the runner of this job with a signal, the way the runner
# pool does when its instance is taken away.
# usage: stop-runner.sh listener|all
#   listener - the signal goes to the runner listener only
#   all      - it also goes to the worker and to the shell of this step, as in the pool,
#              where the whole process group of the runner gets it
set -u
mode=$1

signal() {
  local found=1
  for dir in /proc/[0-9]*; do
    if [ "$(cat "$dir/comm" 2>/dev/null)" = "$1" ]; then
      echo "Sending SIGINT to $1, pid ${dir#/proc/}"
      kill -INT "${dir#/proc/}" && found=0
    fi
  done
  return $found
}

if ! signal Runner.Listener; then
  echo "Runner.Listener was not found or could not be signalled"
  exit 1
fi

if [ "$mode" = all ]; then
  signal Runner.Worker
  kill -INT $$
fi

sleep 120
echo "The runner is still alive two minutes after the signal"
exit 1
