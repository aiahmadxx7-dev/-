/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Circular } from '../types.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';

interface ImageLightboxModalProps {
  circular: Circular | null;
  onClose: () => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  circular,
  onClose,
}) => {
  if (!circular) return null;

  const targetImageUrl =
    circular.imageUrl ||
    (circular.title.includes('الدوام المرن')
      ? '/assets/aistudio/images_17960ecd.jpeg'
      : '/kuwait_official_circular_1793636433802.jpg');

  return (
    <ProfessionalImageViewer
      imageUrl={targetImageUrl}
      title={circular.title}
      decreeNumber={circular.decreeNumber}
      issuer={circular.issuer}
      issueDate={circular.issueDate}
      onClose={onClose}
      isStandaloneModal={true}
    />
  );
};
