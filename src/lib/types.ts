export interface AttestationRecord {
  recipient: string;
  request: {
    url: string;
    header?: string;
    method: string;
    body?: string;
  };
  reponseResolve?: Array<{
    keyName: string;
    parseType?: string;
    parsePath: string;
  }>;
  responseResolves?: Array<{
    keyName: string;
    parseType?: string;
    parsePath: string;
  }>;
  data: string;
  attConditions?: string;
  timestamp: number;
  additionParams?: string;
  attestors?: Array<{
    attestorAddr: string;
    url?: string;
  }>;
  signatures: string[];
}

export interface ExtractedClaim {
  name: string;
  version: string;
  integrity?: string;
}

export interface ReceiptRecord {
  receiptId: string;
  packageName: string;
  version: string;
  canonicalRegistryUrl: string;
  attestationJson: AttestationRecord;
  primusVerified: boolean;
  verifiedAt: string;
  createdAt: string;
  attestorAddresses: string[];
  extractedClaim: ExtractedClaim;
  evidenceSha256?: string;
  schemaVersion: number;
  lastReverifiedAt?: string;
  lastReverifyPassed?: boolean;
}

export interface PublicReceiptView {
  receiptId: string;
  packageName: string;
  version: string;
  canonicalRegistryUrl: string;
  primusVerified: boolean;
  ecdsaVerified: boolean;
  verifiedAt: string;
  createdAt: string;
  attestorAddresses: string[];
  extractedClaim: ExtractedClaim;
  evidenceSha256: string;
  evidenceIntegrityMatch: boolean;
  schemaVersion: number;
  lastReverifiedAt?: string;
  lastReverifyPassed?: boolean;
  attestationInspector: {
    recipient: string;
    requestUrl: string;
    requestMethod: string;
    timestamp: number;
    data: string;
    signatures: string[];
    attestors: Array<{ attestorAddr: string; url?: string }>;
  };
}
