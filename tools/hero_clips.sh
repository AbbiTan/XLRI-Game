#!/bin/sh
# Rebuilds the hero's natural-motion clips from the free motion-capture files in assets/source/mocap
# (100STYLE, CC BY 4.0; CMU Graphics Lab, free) and packs the result into assets/characters.
#   sh tools/hero_clips.sh [path/to/blender]
set -e
B=${1:-/opt/blender/blender-4.2.23-linux-x64/blender}
M=assets/source/mocap
"$B" -b -P tools/retarget_mocap.py -- assets/source/hero_base/Hero_Girl_ual.glb assets/source/characters/Hero_Girl.glb \
  Walk=$M/cmu_07_01-walk.glb:0.9:1.4 \
  WalkBrisk=$M/cmu_105_22-casualquickwalk.glb:0.8:1.3:60 \
  Idle=$M/100style_Proud_ID.glb:3:6 \
  Jog=$M/cmu_16_35-run-jog.glb:0.55:0.85 \
  Sprint=$M/cmu_09_01-run.glb:0.55:0.85 \
  Wave=$M/cmu_141_16-wave-hello.glb@0.15-2.4! \
  Handshake=$M/cmu_141_23-shake-hands.glb@0.35-1.7! \
  PickUp=$M/cmu_137_27-normal-pick-up.glb@4.6-7.6! \
  SitDown=$M/cmu_113_15-sit-in-chair-and-get-up.glb@1.0-3.4 \
  SitIdle=$M/cmu_113_15-sit-in-chair-and-get-up.glb@3.4-5.2~ \
  StandUp=$M/cmu_113_15-sit-in-chair-and-get-up.glb@5.2-7.2 \
  | grep -E "CUT|CLIP|DONE|Error|Traceback"
node tools/pack.mjs | grep -E "Hero|total"
