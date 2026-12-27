/** Server only. A Wallet button appears on cards only when that wallet can really issue a pass. */
export function connectedWallets(env: Record<string, string | undefined> = process.env) {
  return {
    apple: ['APPLE_PASS_TYPE_ID', 'APPLE_TEAM_ID', 'APPLE_PASS_CERT_BASE64', 'APPLE_PASS_KEY_BASE64', 'APPLE_WWDR_CERT_BASE64'].every(name => !!env[name]),
    google: ['GOOGLE_WALLET_ISSUER_ID', 'GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_WALLET_PRIVATE_KEY_BASE64'].every(name => !!env[name]),
  };
}
