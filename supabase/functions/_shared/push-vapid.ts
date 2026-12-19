// Apple can reject an otherwise valid VAPID JWT's contact claim.
// Use the known public app URL for Apple without rotating subscription keys.
export function pushSubject(endpoint: string, configuredSubject: string): string {
  return new URL(endpoint).hostname === "web.push.apple.com"
    ? "https://melfy.lovable.app"
    : configuredSubject;
}