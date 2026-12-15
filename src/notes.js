import * as T from 'three';
import { fingerAxis } from './ik.js';

// A ruled page, a pen and the current stroke. The tip follows the posed
// fingers, including the small lift between successive lines.
export function notes() {
  const pad = new T.Group();
  const paper = document.createElement('canvas');
  paper.width = 384; paper.height = 512;
  const ctx = paper.getContext('2d');
  ctx.fillStyle = '#f6f1dc'; ctx.fillRect(0, 0, 384, 512);
  ctx.fillStyle = '#aac3d1';
  for (let y = 62; y < 500; y += 23) ctx.fillRect(12, y, 360, 1.5);
  ctx.fillStyle = '#ce998e'; ctx.fillRect(47, 14, 1.7, 480);
  ctx.fillStyle = '#39415b'; ctx.font = 'italic 20px serif'; ctx.fillText('XLRI', 54, 44);
  // Preceding lines in the notebook, seen at desk distance.
  ctx.strokeStyle = '#505e81'; ctx.lineWidth = 2;
  for (let row = 0; row < 8; row++) {
    ctx.beginPath();
    for (let i = 0; i < 130 - row % 3 * 13; i++) {
      const px = 57 + i * 2.18, py = 80 + row * 23 - 7 * Math.sin(i * 1.59 + row) * Math.cos(i * .87);
      if ((i + row) % 26 < 3) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const map = new T.CanvasTexture(paper); map.colorSpace = T.SRGBColorSpace;
  const page = new T.Mesh(new T.PlaneGeometry(.178, .236), new T.MeshStandardMaterial({ map, roughness: .91 }));
  page.position.y = .001;
  page.rotation.x = -Math.PI / 2; page.rotation.z = Math.PI;
  const cover = new T.Mesh(new T.BoxGeometry(.186,.006,.245), new T.MeshStandardMaterial({ color: 0x233751 }));
  cover.position.y = -.003;
  const pen = new T.Mesh(new T.CylinderGeometry(.005,.0035,.143,10).translate(0,.0715,0),
    new T.MeshStandardMaterial({ color: 0x132850, roughness: .39 }));
  pad.add(page, cover, pen);
  const tip = new T.Vector3(), q = new T.Quaternion(), hand = new T.Vector3();
  pad.userData.write = (char, seat) => {
    const wrist = char.seatPose.bones.RightHand;
    wrist.getWorldPosition(hand);
    hand.addScaledVector(fingerAxis(char, 'Right', tip).applyQuaternion(wrist.getWorldQuaternion(q)), .092);
    pad.rotation.y = seat.heading;
    pad.position.set(-.10, (seat.deskTop ?? .785) + .008, .665).applyQuaternion(pad.quaternion);
    pad.position.x += seat.x; pad.position.y += seat.y; pad.position.z += seat.z;
    pad.worldToLocal(hand);
    pen.position.set(hand.x + .018, .002, hand.z + .024);
    pen.quaternion.setFromUnitVectors(tip.set(0, 1, 0), hand.sub(pen.position).normalize());
    pen.visible = char.actions.SitWrite.getEffectiveWeight() > .95;
  };
  return pad;
}
