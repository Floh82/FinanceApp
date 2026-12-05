/**
 * Vordefinierte Aktienlisten („Universen“) für den Screener.
 * Symbole im Yahoo-Finance-Format: .VI = Wien, .DE = Xetra, .PA = Paris,
 * .AS = Amsterdam, .MC = Madrid, .MI = Mailand, .SW = Schweiz, .CO = Kopenhagen.
 * Die Zusammensetzung ist eine Auswahl und entspricht nicht zwingend dem
 * jeweils aktuellen offiziellen Index.
 */
export interface Universe {
  id: string;
  name: string;
  flag: string;
  symbols: string[];
}

export const UNIVERSES: Universe[] = [
  {
    id: 'at',
    name: 'Österreich',
    flag: '🇦🇹',
    symbols: [
      'ANDR.VI', 'ATS.VI', 'AGR.VI', 'BG.VI', 'CAI.VI', 'DOC.VI', 'EBS.VI', 'EVN.VI',
      'FLU.VI', 'IIA.VI', 'LNZ.VI', 'MMK.VI', 'OMV.VI', 'PAL.VI', 'POST.VI', 'RBI.VI',
      'SBO.VI', 'STR.VI', 'TKA.VI', 'UQA.VI', 'VER.VI', 'VIG.VI', 'VOE.VI', 'WIE.VI',
    ],
  },
  {
    id: 'de',
    name: 'Deutschland (DAX)',
    flag: '🇩🇪',
    symbols: [
      'ADS.DE', 'AIR.DE', 'ALV.DE', 'BAS.DE', 'BAYN.DE', 'BEI.DE', 'BMW.DE', 'BNR.DE',
      'CBK.DE', 'CON.DE', 'DB1.DE', 'DBK.DE', 'DHL.DE', 'DTE.DE', 'DTG.DE', 'ENR.DE',
      'EOAN.DE', 'FRE.DE', 'G1A.DE', 'HEI.DE', 'HEN3.DE', 'HNR1.DE', 'IFX.DE', 'MBG.DE',
      'MRK.DE', 'MTX.DE', 'MUV2.DE', 'P911.DE', 'PAH3.DE', 'QIA.DE', 'RHM.DE', 'RWE.DE',
      'SAP.DE', 'SHL.DE', 'SIE.DE', 'SRT3.DE', 'SY1.DE', 'VNA.DE', 'VOW3.DE', 'ZAL.DE',
    ],
  },
  {
    id: 'eu',
    name: 'Europa (Euro Stoxx)',
    flag: '🇪🇺',
    symbols: [
      'ASML.AS', 'AD.AS', 'INGA.AS', 'PRX.AS', 'MC.PA', 'OR.PA', 'TTE.PA', 'SAN.PA',
      'AI.PA', 'SU.PA', 'BNP.PA', 'CS.PA', 'EL.PA', 'SAF.PA', 'RMS.PA', 'KER.PA',
      'DG.PA', 'BN.PA', 'ITX.MC', 'IBE.MC', 'SAN.MC', 'BBVA.MC', 'ENEL.MI', 'ISP.MI',
      'UCG.MI', 'ENI.MI', 'RACE.MI', 'ABI.BR', 'NOKIA.HE', 'NOVO-B.CO',
    ],
  },
  {
    id: 'ch',
    name: 'Schweiz (SMI)',
    flag: '🇨🇭',
    symbols: [
      'NESN.SW', 'NOVN.SW', 'ROG.SW', 'UBSG.SW', 'ZURN.SW', 'ABBN.SW', 'CFR.SW', 'LONN.SW',
      'SIKA.SW', 'GIVN.SW', 'HOLN.SW', 'ALC.SW', 'SREN.SW', 'SCMN.SW', 'PGHN.SW', 'GEBN.SW',
      'LOGN.SW', 'KNIN.SW', 'SLHN.SW', 'SOON.SW',
    ],
  },
  {
    id: 'dow',
    name: 'USA (Dow Jones)',
    flag: '🇺🇸',
    symbols: [
      'AAPL', 'AMGN', 'AMZN', 'AXP', 'BA', 'CAT', 'CRM', 'CSCO', 'CVX', 'DIS', 'GS', 'HD',
      'HON', 'IBM', 'JNJ', 'JPM', 'KO', 'MCD', 'MMM', 'MRK', 'MSFT', 'NKE', 'NVDA', 'PG',
      'SHW', 'TRV', 'UNH', 'V', 'VZ', 'WMT',
    ],
  },
  {
    id: 'tech',
    name: 'USA (Tech & Nasdaq)',
    flag: '💻',
    symbols: [
      'GOOGL', 'META', 'AVGO', 'TSLA', 'NFLX', 'ADBE', 'AMD', 'INTC', 'QCOM', 'TXN',
      'ORCL', 'PEP', 'COST', 'PYPL', 'BKNG', 'INTU', 'AMAT', 'MU', 'MA', 'LIN',
    ],
  },
];

export const DEFAULT_WATCHLIST = [
  'MSFT', 'AAPL', 'GOOGL', 'V', 'MA', 'AVGO', 'LIN', 'NOVO-B.CO', 'OMV.VI', 'VER.VI',
];
