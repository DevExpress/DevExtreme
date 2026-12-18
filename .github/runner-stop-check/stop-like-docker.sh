#!/bin/bash
# Temporary, not for merging.
# usage: stop-like-docker.sh show|stop
#   show - prints how the runner of this job was started
#   stop - sends the runner the signal that "docker stop" sends, but only to a runner that
#          was started by the new pool script and therefore handles it
set -u
mode=$1

handles_term() {
  local caught
  caught=$(awk '/^SigCgt:/ { print $2 }' /proc/1/status)
  (( (0x$caught & 0x4000) != 0 ))
}

show() {
  echo "PID 1: $(tr '\0' ' ' < /proc/1/cmdline)"
  grep -E '^(Uid|SigIgn|SigCgt):' /proc/1/status
  echo "User of this step: $(id -u)"
  echo "RUNNER_MANUALLY_TRAP_SIG of PID 1: $(tr '\0' '\n' < /proc/1/environ 2>/dev/null | grep '^RUNNER_MANUALLY_TRAP_SIG=' || echo 'not set or not readable')"
  echo "RUNNER_MANUALLY_TRAP_SIG of this step: ${RUNNER_MANUALLY_TRAP_SIG:-not set}"
  if handles_term; then
    echo "PID 1 handles SIGTERM"
  else
    echo "PID 1 does not handle SIGTERM"
  fi
  echo "Processes (pid, parent, group, name):"
  local dir rest
  for dir in /proc/[0-9]*; do
    rest=$(sed 's/^.*) //' "$dir/stat" 2>/dev/null) || continue
    set -- $rest
    [ $# -ge 3 ] || continue
    echo "  ${dir#/proc/} $2 $3 $(cat "$dir/comm" 2>/dev/null)"
  done
}

stop() {
  case "$(tr '\0' ' ' < /proc/1/cmdline)" in
    *run.sh*) ;;
    *)
      echo "PID 1 is not run.sh. The signal is not sent."
      exit 1
      ;;
  esac

  if ! handles_term; then
    echo "run.sh does not handle SIGTERM: this runner was started by the old pool script. The signal is not sent."
    exit 1
  fi

  echo "run.sh handles SIGTERM: this runner was started by the new pool script"
  echo "Sending SIGTERM to PID 1, as docker stop does"
  if ! kill -TERM 1; then
    echo "The signal could not be sent"
    exit 1
  fi

  sleep 60
  echo "The runner is still alive a minute after the signal"
  exit 1
}

"$mode"
