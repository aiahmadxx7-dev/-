/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ALL_STAGES_TIMETABLES,
  AllStagesSchoolTimetable,
  StagePeriodItem,
} from './AllStagesSchoolTimetable.tsx';

export type SecondaryPeriodSchedule = StagePeriodItem;
export const SECONDARY_TIMETABLE: StagePeriodItem[] =
  ALL_STAGES_TIMETABLES['ثانوي'].schedule;

export interface SecondarySchoolTimetableProps {
  defaultExpanded?: boolean;
}

export const SecondarySchoolTimetable: React.FC<SecondarySchoolTimetableProps> = ({
  defaultExpanded = true,
}) => {
  return (
    <AllStagesSchoolTimetable
      defaultStage="ثانوي"
      defaultExpanded={defaultExpanded}
    />
  );
};
