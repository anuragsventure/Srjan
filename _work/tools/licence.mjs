// The licence rule used by the image build. Kept in its own file so it can be tested (see test-licence.mjs).
export function freeLicence(m) {
  const s = (m.lic || '').toLowerCase();
  // Never accepted, whatever else the record says
  if (/gfdl|gnu free|free art|\bfal\b|licence art libre|non[- ]?commercial|no[- ]?deriv|[- ]nc\b|[- ]nd\b|[- ]nc[- ]|[- ]nd[- ]|non[- ]free|fair use|all rights reserved|restricted/.test(s)) return false;
  if (/^(cc0|cc[- ]by|cc[- ]by[- ]sa|public domain|pd\b|pd-|no restrictions)/.test(s)) return true;
  // Unclear or missing wording is not accepted
  return false;
}
