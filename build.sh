#!/bin/sh
set -eu
export PATH="$PATH:$HOME/.blood/bin:$HOME/.local/lastlight-llvm/usr/lib/llvm-21/bin"
blood build lastlight.root --emit cdylib --target wasm32-unknown-unknown -o public/lastlight.wasm
