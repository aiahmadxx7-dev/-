/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface CarVisualRefs {
  group: THREE.Group;
  wheels: THREE.Group[];
  brakeLights: THREE.Mesh[];
  headlights: THREE.Mesh[];
  exhaustPipes: THREE.Mesh[];
  bodyMaterial: THREE.MeshStandardMaterial;
}

export type CarColorPreset = 'emerald' | 'blue' | 'gold' | 'red' | 'onyx';

export const CAR_COLORS: Record<CarColorPreset, { hex: number; nameAr: string; nameEn: string; css: string }> = {
  emerald: { hex: 0x059669, nameAr: 'أخضر كويتي ملكي', nameEn: 'Kuwait Emerald', css: '#059669' },
  blue: { hex: 0x2563eb, nameAr: 'أزرق كحلي رياضي', nameEn: 'Cobalt Blue', css: '#2563eb' },
  gold: { hex: 0xd97706, nameAr: 'ذهبي صحراوي فخم', nameEn: 'Desert Gold', css: '#d97706' },
  red: { hex: 0xdc2626, nameAr: 'أحمر قرمزي ناري', nameEn: 'Crimson Red', css: '#dc2626' },
  onyx: { hex: 0x1e293b, nameAr: 'أسود فحمي ليلي', nameEn: 'Midnight Onyx', css: '#1e293b' },
};

export class Car3DBuilder {
  /**
   * Build high-fidelity 3D Hero Car with 10+ distinct components
   */
  public static createHeroCar(colorPreset: CarColorPreset = 'emerald'): CarVisualRefs {
    const group = new THREE.Group();

    const carColorHex = CAR_COLORS[colorPreset]?.hex ?? CAR_COLORS.emerald.hex;

    // 1. Materials
    const bodyMat = new THREE.MeshStandardMaterial({
      color: carColorHex,
      metalness: 0.85,
      roughness: 0.2,
      envMapIntensity: 1.2,
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.3,
      roughness: 0.8,
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85,
    });

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.9,
      metalness: 0.1,
    });

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.15,
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.5,
      roughness: 0.1,
    });

    const brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e1e,
      emissive: 0xcc0000,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.95,
      roughness: 0.1,
    });

    // 2. Primary Silhouette: Main Lower Chassis
    const chassisGeo = new THREE.BoxGeometry(1.8, 0.45, 4.2);
    const chassis = new THREE.Mesh(chassisGeo, bodyMat);
    chassis.position.y = 0.45;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    // Front Bumper & Splitter
    const splitterGeo = new THREE.BoxGeometry(1.84, 0.1, 0.6);
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.24, 2.15);
    group.add(splitter);

    // Front Hood Slope
    const hoodGeo = new THREE.BoxGeometry(1.68, 0.2, 1.4);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 0.62, 1.1);
    hood.rotation.x = -0.06;
    hood.castShadow = true;
    group.add(hood);

    // Hood Air Scoop / Intake
    const scoopGeo = new THREE.BoxGeometry(0.5, 0.08, 0.6);
    const scoop = new THREE.Mesh(scoopGeo, carbonMat);
    scoop.position.set(0, 0.73, 1.0);
    group.add(scoop);

    // 3. Cabin & Greenhouse (Upper body)
    const cabinGeo = new THREE.BoxGeometry(1.5, 0.52, 2.0);
    const cabin = new THREE.Mesh(cabinGeo, bodyMat);
    cabin.position.set(0, 0.88, -0.2);
    cabin.castShadow = true;
    group.add(cabin);

    // Windshield (Front glass)
    const windshieldGeo = new THREE.BoxGeometry(1.42, 0.46, 0.06);
    const windshield = new THREE.Mesh(windshieldGeo, glassMat);
    windshield.position.set(0, 0.86, 0.8);
    windshield.rotation.x = -0.45;
    group.add(windshield);

    // Rear Windshield
    const rearGlassGeo = new THREE.BoxGeometry(1.4, 0.44, 0.06);
    const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
    rearGlass.position.set(0, 0.88, -1.2);
    rearGlass.rotation.x = 0.48;
    group.add(rearGlass);

    // Side Windows
    const sideGlassLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 1.5), glassMat);
    sideGlassLeft.position.set(-0.76, 0.88, -0.2);
    group.add(sideGlassLeft);

    const sideGlassRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 1.5), glassMat);
    sideGlassRight.position.set(0.76, 0.88, -0.2);
    group.add(sideGlassRight);

    // Roof Panel
    const roofGeo = new THREE.BoxGeometry(1.42, 0.06, 1.4);
    const roof = new THREE.Mesh(roofGeo, carbonMat);
    roof.position.set(0, 1.15, -0.25);
    group.add(roof);

    // 4. Rear Spoiler (Wing)
    const wingGeo = new THREE.BoxGeometry(1.9, 0.08, 0.4);
    const wing = new THREE.Mesh(wingGeo, carbonMat);
    wing.position.set(0, 1.05, -2.0);
    wing.castShadow = true;
    group.add(wing);

    // Wing Struts
    const strutLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.1), carbonMat);
    strutLeft.position.set(-0.55, 0.85, -2.0);
    group.add(strutLeft);

    const strutRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.1), carbonMat);
    strutRight.position.set(0.55, 0.85, -2.0);
    group.add(strutRight);

    // 5. Headlights & Grille
    const headlights: THREE.Mesh[] = [];
    const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.08), headlightMat);
    hlLeft.position.set(-0.62, 0.55, 2.12);
    group.add(hlLeft);
    headlights.push(hlLeft);

    const hlRight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.08), headlightMat);
    hlRight.position.set(0.62, 0.55, 2.12);
    group.add(hlRight);
    headlights.push(hlRight);

    // Center Grille
    const grilleGeo = new THREE.BoxGeometry(0.65, 0.22, 0.05);
    const grille = new THREE.Mesh(grilleGeo, carbonMat);
    grille.position.set(0, 0.42, 2.12);
    group.add(grille);

    // 6. Brake Lights (Rear)
    const brakeLights: THREE.Mesh[] = [];
    const blLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.06), brakeLightMat);
    blLeft.position.set(-0.62, 0.56, -2.12);
    group.add(blLeft);
    brakeLights.push(blLeft);

    const blRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.06), brakeLightMat);
    blRight.position.set(0.62, 0.56, -2.12);
    group.add(blRight);
    brakeLights.push(blRight);

    // 7. Dual Exhaust Pipes
    const exhaustPipes: THREE.Mesh[] = [];
    const exhaustGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.25, 12);
    exhaustGeo.rotateX(Math.PI / 2);

    const exLeft = new THREE.Mesh(exhaustGeo, chromeMat);
    exLeft.position.set(-0.4, 0.25, -2.18);
    group.add(exLeft);
    exhaustPipes.push(exLeft);

    const exRight = new THREE.Mesh(exhaustGeo, chromeMat);
    exRight.position.set(0.4, 0.25, -2.18);
    group.add(exRight);
    exhaustPipes.push(exRight);

    // 8. Wheels (4 Independent Rotating Wheels with Rims)
    const wheelPositions = [
      { x: -0.92, y: 0.35, z: 1.35 },  // Front Left
      { x: 0.92, y: 0.35, z: 1.35 },   // Front Right
      { x: -0.92, y: 0.35, z: -1.35 }, // Rear Left
      { x: 0.92, y: 0.35, z: -1.35 },  // Rear Right
    ];

    const wheels: THREE.Group[] = [];

    wheelPositions.forEach((pos, idx) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(pos.x, pos.y, pos.z);

      // Tire
      const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 20);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      wheelGroup.add(tire);

      // Rim
      const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.29, 16);
      rimGeo.rotateZ(Math.PI / 2);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelGroup.add(rim);

      // Rim Center Nut
      const nutGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.31, 8);
      nutGeo.rotateZ(Math.PI / 2);
      const nut = new THREE.Mesh(nutGeo, chromeMat);
      wheelGroup.add(nut);

      group.add(wheelGroup);
      wheels.push(wheelGroup);
    });

    // 9. Soft Contact Shadow Plane Grounding
    const shadowGeo = new THREE.PlaneGeometry(2.4, 4.8);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.4)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.02; // Ground offset to prevent Z-fighting
    group.add(shadowMesh);

    return {
      group,
      wheels,
      brakeLights,
      headlights,
      exhaustPipes,
      bodyMaterial: bodyMat,
    };
  }

  /**
   * Create Traffic vehicles (Sedan, SUV, or Delivery Van)
   */
  public static createTrafficCar(type: 'sedan' | 'suv' | 'van' = 'sedan', colorHex = 0x3b82f6): THREE.Group {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.6,
      roughness: 0.3,
    });

    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, transparent: true, opacity: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffeedd, emissiveIntensity: 1.0 });
    const blMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.7 });

    if (type === 'suv') {
      // SUV Body
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 4.4), bodyMat);
      chassis.position.y = 0.6;
      chassis.castShadow = true;
      group.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 2.8), bodyMat);
      cabin.position.set(0, 1.25, -0.4);
      cabin.castShadow = true;
      group.add(cabin);

      // Windows
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.05), glassMat);
      windshield.position.set(0, 1.2, 1.05);
      windshield.rotation.x = -0.3;
      group.add(windshield);
    } else if (type === 'van') {
      // Delivery Van Body
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 4.8), darkMat);
      chassis.position.y = 0.6;
      chassis.castShadow = true;
      group.add(chassis);

      const vanBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 4.6), bodyMat);
      vanBody.position.set(0, 1.45, -0.1);
      vanBody.castShadow = true;
      group.add(vanBody);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 0.05), glassMat);
      windshield.position.set(0, 1.45, 2.22);
      group.add(windshield);
    } else {
      // Sedan Body
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 4.0), bodyMat);
      chassis.position.y = 0.45;
      chassis.castShadow = true;
      group.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 2.0), bodyMat);
      cabin.position.set(0, 0.9, -0.1);
      cabin.castShadow = true;
      group.add(cabin);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.05), glassMat);
      windshield.position.set(0, 0.88, 0.9);
      windshield.rotation.x = -0.45;
      group.add(windshield);
    }

    // Headlights & Tail Lights
    const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), hlMat);
    hl1.position.set(-0.65, 0.5, 2.05);
    group.add(hl1);
    const hl2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), hlMat);
    hl2.position.set(0.65, 0.5, 2.05);
    group.add(hl2);

    const bl1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), blMat);
    bl1.position.set(-0.65, 0.55, -2.05);
    group.add(bl1);
    const bl2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), blMat);
    bl2.position.set(0.65, 0.55, -2.05);
    group.add(bl2);

    // 4 Wheels
    const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 14);
    tireGeo.rotateZ(Math.PI / 2);

    [
      { x: -0.92, y: 0.35, z: 1.3 },
      { x: 0.92, y: 0.35, z: 1.3 },
      { x: -0.92, y: 0.35, z: -1.3 },
      { x: 0.92, y: 0.35, z: -1.3 },
    ].forEach((pos) => {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(pos.x, pos.y, pos.z);
      group.add(tire);
    });

    return group;
  }
}
