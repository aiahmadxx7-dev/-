/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface RoadChunk {
  group: THREE.Group;
  baseZ: number;
}

export interface CollectibleItem {
  id: string;
  mesh: THREE.Group;
  type: 'coin' | 'nitro';
  lane: number;
  z: number;
  active: boolean;
  baseY: number;
}

export interface HazardItem {
  id: string;
  mesh: THREE.Group;
  lane: number;
  z: number;
  active: boolean;
}

export class WorldBuilder {
  public static readonly ROAD_WIDTH = 18; // 4 lanes (~4.2m each + shoulders)
  public static readonly LANE_POSITIONS = [-6.3, -2.1, 2.1, 6.3]; // 4 lanes centered
  public static readonly CHUNK_LENGTH = 160;
  public static readonly CHUNK_COUNT = 4;

  /**
   * Create Road Segment
   */
  public static createRoadChunk(index: number): RoadChunk {
    const group = new THREE.Group();
    const length = this.CHUNK_LENGTH;

    // 1. Asphalt Road Bed
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.85,
      metalness: 0.1,
    });
    const roadGeo = new THREE.PlaneGeometry(this.ROAD_WIDTH, length);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // 2. Yellow Edge Lines
    const edgeLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const edgeGeo = new THREE.PlaneGeometry(0.35, length);
    edgeGeo.rotateX(-Math.PI / 2);

    const leftEdge = new THREE.Mesh(edgeGeo, edgeLineMat);
    leftEdge.position.set(-this.ROAD_WIDTH / 2 + 0.35, 0.02, 0);
    group.add(leftEdge);

    const rightEdge = new THREE.Mesh(edgeGeo, edgeLineMat);
    rightEdge.position.set(this.ROAD_WIDTH / 2 - 0.35, 0.02, 0);
    group.add(rightEdge);

    // 3. Dashed White Lane Dividers (between 4 lanes: x = -4.2, 0, 4.2)
    const dashLineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dashGeo = new THREE.PlaneGeometry(0.25, 4);
    dashGeo.rotateX(-Math.PI / 2);

    const laneSeparators = [-4.2, 0, 4.2];
    for (const lx of laneSeparators) {
      for (let dz = -length / 2 + 3; dz < length / 2; dz += 8) {
        const dash = new THREE.Mesh(dashGeo, dashLineMat);
        dash.position.set(lx, 0.02, dz);
        group.add(dash);
      }
    }

    // 4. Concrete Curbs / Barriers
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const curbGeo = new THREE.BoxGeometry(0.6, 0.4, length);
    const leftCurb = new THREE.Mesh(curbGeo, curbMat);
    leftCurb.position.set(-this.ROAD_WIDTH / 2 - 0.3, 0.2, 0);
    group.add(leftCurb);

    const rightCurb = new THREE.Mesh(curbGeo, curbMat);
    rightCurb.position.set(this.ROAD_WIDTH / 2 + 0.3, 0.2, 0);
    group.add(rightCurb);

    // 5. Desert Ground Sand
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xc29b62,
      roughness: 0.95,
      metalness: 0.0,
    });
    const sandGeo = new THREE.PlaneGeometry(160, length);
    sandGeo.rotateX(-Math.PI / 2);

    const leftSand = new THREE.Mesh(sandGeo, sandMat);
    leftSand.position.set(-this.ROAD_WIDTH / 2 - 80, -0.05, 0);
    group.add(leftSand);

    const rightSand = new THREE.Mesh(sandGeo, sandMat);
    rightSand.position.set(this.ROAD_WIDTH / 2 + 80, -0.05, 0);
    group.add(rightSand);

    // 6. Street Lamps & Palm Trees along shoulders
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const lampLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a }); // warm sodium glow

    for (let dz = -length / 2 + 15; dz < length / 2; dz += 35) {
      // Left Street Lamp
      const lampLeft = this.createStreetLamp(lampMat, lampLightMat);
      lampLeft.position.set(-this.ROAD_WIDTH / 2 - 1.5, 0, dz);
      lampLeft.rotation.y = Math.PI / 2;
      group.add(lampLeft);

      // Right Palm Tree
      const palm = this.createPalmTree();
      palm.position.set(this.ROAD_WIDTH / 2 + 3.5 + (Math.sin(dz) * 1.5), 0, dz + 10);
      palm.scale.setScalar(0.85 + Math.random() * 0.3);
      group.add(palm);

      // Left Palm Tree (offset)
      const palmLeft = this.createPalmTree();
      palmLeft.position.set(-this.ROAD_WIDTH / 2 - 4.5 - (Math.cos(dz) * 1.5), 0, dz - 8);
      palmLeft.scale.setScalar(0.8 + Math.random() * 0.3);
      group.add(palmLeft);
    }

    const baseZ = -index * length;
    group.position.z = baseZ;

    return { group, baseZ };
  }

  /**
   * Street Lamp Prop
   */
  private static createStreetLamp(metalMat: THREE.Material, lightMat: THREE.Material): THREE.Group {
    const lamp = new THREE.Group();

    // Pole
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 7.5, 8);
    const pole = new THREE.Mesh(poleGeo, metalMat);
    pole.position.y = 3.75;
    lamp.add(pole);

    // Curved arm extending towards road
    const armGeo = new THREE.BoxGeometry(2.5, 0.1, 0.1);
    const arm = new THREE.Mesh(armGeo, metalMat);
    arm.position.set(1.2, 7.3, 0);
    arm.rotation.z = -0.15;
    lamp.add(arm);

    // Lamp fixture head
    const headGeo = new THREE.BoxGeometry(0.8, 0.15, 0.4);
    const head = new THREE.Mesh(headGeo, metalMat);
    head.position.set(2.4, 7.1, 0);
    lamp.add(head);

    // Glowing bulb surface
    const bulbGeo = new THREE.PlaneGeometry(0.7, 0.35);
    bulbGeo.rotateX(Math.PI / 2);
    const bulb = new THREE.Mesh(bulbGeo, lightMat);
    bulb.position.set(2.4, 7.02, 0);
    lamp.add(bulb);

    return lamp;
  }

  /**
   * Procedural Palm Tree Prop
   */
  private static createPalmTree(): THREE.Group {
    const palm = new THREE.Group();

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x785638, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });

    // Trunk with slight natural curve
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.45, 6, 7);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 3;
    trunk.rotation.z = 0.08 * (Math.random() - 0.5);
    palm.add(trunk);

    // Palm Leaves Fronds
    const leafGeo = new THREE.ConeGeometry(1.6, 4.2, 5);
    leafGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0, 5.8, 0);
      leaf.rotation.y = angle;
      leaf.rotation.x = 0.55;
      palm.add(leaf);
    }

    return palm;
  }

  /**
   * Distant Kuwait City Skyline Backdrop (Kuwait Towers, Al Hamra, towers silhouette)
   */
  public static createSkylineBackdrop(): THREE.Group {
    const skyline = new THREE.Group();

    const towerMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.45,
    });

    // Distant Kuwait Towers Group
    const ktGroup = new THREE.Group();
    // Main Kuwait Tower
    const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(3, 75, 12), towerMat);
    mainSpire.position.y = 37.5;
    ktGroup.add(mainSpire);

    // Lower sphere
    const sphere1 = new THREE.Mesh(new THREE.SphereGeometry(7, 14, 14), towerMat);
    sphere1.position.y = 42;
    ktGroup.add(sphere1);

    // Upper sphere
    const sphere2 = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 12), towerMat);
    sphere2.position.y = 56;
    ktGroup.add(sphere2);

    // Secondary Kuwait Tower (1 sphere)
    const secSpire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 55, 10), towerMat);
    secSpire.position.set(16, 27.5, 0);
    ktGroup.add(secSpire);

    const sphere3 = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 12), towerMat);
    sphere3.position.set(16, 36, 0);
    ktGroup.add(sphere3);

    // Third tower (needle)
    const thirdNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 40, 8), towerMat);
    thirdNeedle.position.set(30, 20, 0);
    ktGroup.add(thirdNeedle);

    ktGroup.position.set(70, 0, -320);
    skyline.add(ktGroup);

    // Al Hamra Tower silhouette (curved skyscraper)
    const alHamra = new THREE.Mesh(new THREE.BoxGeometry(18, 90, 14), towerMat);
    alHamra.position.set(-90, 45, -340);
    alHamra.rotation.y = 0.25;
    skyline.add(alHamra);

    // Generic skyline towers
    const towerWidths = [12, 16, 14, 20, 15, 18, 22];
    const towerHeights = [45, 60, 52, 70, 48, 65, 55];
    const offsets = [-150, -120, -50, 20, 110, 140, 170];

    for (let i = 0; i < offsets.length; i++) {
      const bGeo = new THREE.BoxGeometry(towerWidths[i], towerHeights[i], 12);
      const building = new THREE.Mesh(bGeo, towerMat);
      building.position.set(offsets[i], towerHeights[i] / 2, -350 - i * 10);
      skyline.add(building);
    }

    return skyline;
  }

  /**
   * Create Gold Ministry Coin Pickups
   */
  public static createCoinMesh(): THREE.Group {
    const coinGroup = new THREE.Group();

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.95,
      roughness: 0.2,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
    });

    const coinGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.15, 20);
    coinGeo.rotateX(Math.PI / 2);
    const coin = new THREE.Mesh(coinGeo, goldMat);
    coin.castShadow = true;
    coinGroup.add(coin);

    // Inner embossed star emblem
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
    const starGeo = new THREE.OctahedronGeometry(0.35);
    const star = new THREE.Mesh(starGeo, starMat);
    coinGroup.add(star);

    return coinGroup;
  }

  /**
   * Create Nitro Canister Pickup
   */
  public static createNitroMesh(): THREE.Group {
    const nitroGroup = new THREE.Group();

    // Cyan glowing bottle
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0x0891b2,
      emissiveIntensity: 0.6,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.1,
    });

    // Bottle cylinder
    const bottleGeo = new THREE.CylinderGeometry(0.35, 0.35, 1.1, 14);
    const bottle = new THREE.Mesh(bottleGeo, bodyMat);
    nitroGroup.add(bottle);

    // Valve cap
    const capGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.3, 10);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.65;
    nitroGroup.add(cap);

    // Ring glow
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    const ringGeo = new THREE.TorusGeometry(0.38, 0.04, 8, 16);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.1;
    nitroGroup.add(ring);

    return nitroGroup;
  }

  /**
   * Create Traffic Cone Hazard Mesh
   */
  public static createHazardMesh(): THREE.Group {
    const hazardGroup = new THREE.Group();

    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xf97316, // Orange
      roughness: 0.5,
    });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

    // Square Base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.8), baseMat);
    base.position.y = 0.04;
    hazardGroup.add(base);

    // Cone Body
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 14), coneMat);
    cone.position.y = 0.54;
    hazardGroup.add(cone);

    // Reflective Stripe
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 14), stripeMat);
    stripe.position.y = 0.52;
    hazardGroup.add(stripe);

    return hazardGroup;
  }
}
