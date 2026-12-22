export type SafetyRole = 'emergency' | 'counselling' | 'reporting';

export interface SafetyCard {
  id: string;
  helplineId: string;
  number: string;
  dialNumber: string;
  role: SafetyRole;
}

/**
 * Offline safety cards. Each number has one clear role: emergency response,
 * counselling/support, or reporting. Nothing here promises safety or a result.
 */
export const SAFETY_CARDS: readonly SafetyCard[] = [
  {
    id: 'emergency-police',
    helplineId: 'police',
    number: '15',
    dialNumber: '15',
    role: 'emergency',
  },
  {
    id: 'emergency-rescue',
    helplineId: 'rescue',
    number: '1122',
    dialNumber: '1122',
    role: 'emergency',
  },
  {
    id: 'support-pcsw',
    helplineId: 'pcsw',
    number: '1043',
    dialNumber: '1043',
    role: 'counselling',
  },
  {
    id: 'support-drf',
    helplineId: 'drf',
    number: '0800-39393',
    dialNumber: '080039393',
    role: 'counselling',
  },
  {
    id: 'report-nccia',
    helplineId: 'nccia',
    number: '1799',
    dialNumber: '1799',
    role: 'reporting',
  },
] as const;
