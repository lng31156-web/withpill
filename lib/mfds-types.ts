export interface MfdsDurFlag {
  type: '용량주의' | '서방정 분할주의' | '노인주의' | '병용금기' | string;
  detail: string;
}

export interface MfdsDosageRecord {
  key: string;
  medId: string | null;
  otcHint: string | null;
  aliases: string[];
  itemSeq: string;
  itemName: string;
  entpName: string;
  etcOtcCode: string;
  chart: string;
  mainIngr: string;
  efficacySummary: string;
  officialDosageSummary: string;
  officialDosageRaw: string;
  easyUseText: string | null;
  easyInteractionText: string | null;
  easyWarnText: string | null;
  durFlags: MfdsDurFlag[];
  inferredHour: number;
  inferredTimingLabel: string;
  changeDate: string;
  nedrugUrl: string;
}

export interface MfdsDosageDatabase {
  syncedAt: string;
  authority: string;
  apisUsed: string[];
  stats: {
    syncedProducts: number;
    totalDurIngredientTabooPairs: number;
    totalDurProductTabooRows: number;
  };
  records: MfdsDosageRecord[];
}
