export interface Helpline {
  id: string;
  label: string;
  display: string;
  dialNumber: string;
}

export const HELPLINES: readonly Helpline[] = [
  {
    id: 'police',
    label: 'Police',
    display: '15',
    dialNumber: '15',
  },
  {
    id: 'rescue',
    label: 'Rescue',
    display: '1122',
    dialNumber: '1122',
  },
  {
    id: 'pcsw',
    label: 'PCSW Helpline',
    display: '1043',
    dialNumber: '1043',
  },
  {
    id: 'drf',
    label: 'DRF Helpline',
    display: '0800-39393',
    dialNumber: '080039393',
  },
  {
    id: 'nccia',
    label: 'NCCIA Helpline',
    display: '1799',
    dialNumber: '1799',
  },
] as const;
